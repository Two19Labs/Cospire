import "server-only";

import { questionImagesBucket, questionImageUrlTtlSeconds } from "@/features/question-bank/storage";
import type { QuestionType } from "@/features/question-bank/question-input";
import { createAdminSupabaseClient } from "@/shared/db/supabase/admin";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { buildItems, sectionName, type EnteredSection, type PaperItem, type PaperSection, type PlacedQuestion } from "../paper";
import { effectiveMarks } from "../scoring";
import type { AttemptSummary } from "./student-mocks";

export interface PaperQuestion {
  body: string;
  id: number;
  imageUrls: string[];
  marks: number;
  options: { id: string; text: string }[];
  type: QuestionType;
  wordLimit: number | null;
}

export interface Response {
  answer: unknown;
  isCorrect: boolean | null;
  marksAwarded: number | null;
  markedForReview: boolean;
}

export interface AttemptView {
  attempt: AttemptSummary & { mockId: number };
  entered: EnteredSection[];
  items: PaperItem[];
  mock: { durationMinutes: number; isTopicTest: boolean; negativeMarking: number; negativeMarkingTypes: string[]; proctoringEnabled: boolean; title: string };
  questions: Map<number, PaperQuestion>;
  responses: Map<number, Response>;
  sections: PaperSection[];
}

export function readOptions(raw: unknown): { id: string; text: string }[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) =>
    entry && typeof entry === "object" && typeof entry.id === "string" && typeof entry.text === "string"
      ? [{ id: entry.id, text: entry.text }]
      : [],
  );
}

export function readImagePaths(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) => {
    if (typeof entry === "string") return [entry];
    if (entry && typeof entry === "object" && typeof entry.path === "string") return [entry.path];
    return [];
  });
}

// The image bucket has no student policy, so once RLS has returned the question
// -- which is the proof the student may see it -- its images are signed with the
// server key for ten minutes. The key never leaves the server.
export async function signAttemptImagePaths(paths: string[]): Promise<Map<string, string>> {
  const signed = new Map<string, string>();
  if (paths.length === 0) return signed;
  const { data } = await createAdminSupabaseClient()
    .storage.from(questionImagesBucket)
    .createSignedUrls(paths, questionImageUrlTtlSeconds);
  for (const entry of data ?? []) if (entry.path && entry.signedUrl) signed.set(entry.path, entry.signedUrl);
  return signed;
}

interface OutlineRow {
  mock_section_id: number;
  parent_id: number | null;
  question_id: number;
  question_type: string;
  sort_order: number;
}

type SessionClient = Awaited<ReturnType<typeof createServerSupabaseClient>>;

// `public.attempt_outline` (20260927110000): ids, parents, sections and types of
// the caller's own attempt, never a body or a key. Typed by hand here only
// until that migration is applied and `npm run db:types` adds it to the
// generated types; then call `supabase.rpc("attempt_outline", ...)` directly.
// Null when the function is not there yet.
async function readOutline(supabase: SessionClient, attemptId: number): Promise<OutlineRow[] | null> {
  const call = supabase.rpc as unknown as (
    fn: "attempt_outline",
    args: { p_attempt_id: number },
  ) => PromiseLike<{ data: OutlineRow[] | null; error: { message: string } | null }>;
  const { data, error } = await call.call(supabase, "attempt_outline", { p_attempt_id: attemptId });
  return error || !data ? null : data;
}

// Everything one attempt screen needs, read through the student's own session:
// RLS returns the attempt only to its owner and the paper's questions only
// while they have an attempt on it. Null when either is refused.
//
// Question images are the one read that is not the student's. The image bucket
// has no student policy, so after RLS has returned the question -- which is the
// proof the student may see it -- its images are signed with the server key for
// ten minutes. The key never leaves the server.
export async function getAttemptView(attemptId: number): Promise<AttemptView | null> {
  const supabase = await createServerSupabaseClient();

  // Round trips that need only the attempt id go out together with the
  // attempt itself; only the paper's reads wait for its mock id. The outline
  // used to be read last, after the questions, which cost a round trip on
  // every exam screen and result page (UI audit, 2026-10-09).
  //
  // The attempt and its answers carry a signal because Next hands a repeated
  // identical read its first answer again within one render, and a read with a
  // signal is exempt. The result page reads, scores and reads again: without
  // this it showed "—" for the score it had just stored.
  const { signal } = new AbortController();
  const [attemptResult, enteredResult, responseResult, outline] = await Promise.all([
    supabase
      .from("attempts")
      .select("id, mock_id, course_id, proctored, score, started_at, status, submitted_at, submitted_by")
      .eq("id", attemptId)
      .abortSignal(signal)
      .maybeSingle(),
    supabase.from("attempt_sections").select("mock_section_id, started_at, submitted_at").eq("attempt_id", attemptId),
    supabase
      .from("attempt_responses")
      .select("question_id, answer, marked_for_review, is_correct, marks_awarded")
      .eq("attempt_id", attemptId)
      .abortSignal(signal),
    readOutline(supabase, attemptId),
  ]);
  const { data: attempt, error } = attemptResult;
  if (error) throw new Error(`Unable to read the attempt: ${error.message}`);
  if (!attempt) return null;

  const [mockResult, sectionResult, placedResult] = await Promise.all([
    supabase
      .from("mocks")
      .select("title, duration_minutes, is_topic_test, negative_marking, negative_marking_types, proctoring_enabled")
      .eq("id", attempt.mock_id)
      .maybeSingle(),
    supabase.from("mock_sections").select("id, title, duration_minutes, sort_order, marks").eq("mock_id", attempt.mock_id),
    supabase
      .from("mock_questions")
      .select("question_id, mock_section_id, sort_order")
      .eq("mock_id", attempt.mock_id)
      .order("sort_order"),
  ]);
  for (const result of [mockResult, sectionResult, placedResult, enteredResult, responseResult]) {
    if (result.error) throw new Error(`Unable to read the paper: ${result.error.message}`);
  }
  if (!mockResult.data) return null;

  const topIds = (placedResult.data ?? []).map((row) => row.question_id);
  const questionColumns = "id, parent_id, type, body, options, images, marks, word_limit, archived_at";
  const [topResult, childResult] = topIds.length
    ? await Promise.all([
        supabase.from("questions").select(questionColumns).in("id", topIds),
        supabase.from("questions").select(questionColumns).in("parent_id", topIds).order("id"),
      ])
    : [{ data: [], error: null }, { data: [], error: null }];
  if (topResult.error) throw new Error(`Unable to read questions: ${topResult.error.message}`);
  if (childResult.error) throw new Error(`Unable to read questions: ${childResult.error.message}`);

  // The builder places a DI set as its passage *and* each sub-question, so a
  // question can arrive through both reads. One row per question.
  const rows = [...new Map([...(topResult.data ?? []), ...(childResult.data ?? [])].map((row) => [row.id, row])).values()];

  // The paper's shape. While a sectioned paper is open, questions of sections
  // not yet entered are unreadable (20260927110000), so their ids, parents and
  // types come from the outline instead; without it (before that migration)
  // the readable rows are the whole paper anyway.
  const parentOf = new Map<number, number | null>(
    outline ? outline.map((row) => [row.question_id, row.parent_id]) : rows.map((row) => [row.id, row.parent_id]),
  );
  const typeOf = new Map<number, string>(
    outline ? outline.map((row) => [row.question_id, row.question_type]) : rows.map((row) => [row.id, row.type]),
  );
  const placedIds = new Set(topIds);
  const signed = await signAttemptImagePaths(rows.flatMap((row) => readImagePaths(row.images)));

  // Marks come from the mock where its section sets them (D19).
  const marksBySection = new Map((sectionResult.data ?? []).map((row) => [row.id, row.marks === null ? null : Number(row.marks)]));
  const sectionMarksOf = new Map(
    (placedResult.data ?? []).map((row) => [row.question_id, marksBySection.get(row.mock_section_id) ?? null]),
  );

  const questions = new Map<number, PaperQuestion>();
  for (const row of rows) {
    questions.set(row.id, {
      body: row.body,
      id: row.id,
      imageUrls: readImagePaths(row.images).flatMap((path) => signed.get(path) ?? []),
      marks: effectiveMarks(row, sectionMarksOf.get(row.id)),
      options: readOptions(row.options),
      type: row.type as QuestionType,
      wordLimit: row.word_limit,
    });
  }

  const sections: PaperSection[] = (sectionResult.data ?? []).map((row) => ({
    durationMinutes: row.duration_minutes,
    id: row.id,
    sortOrder: row.sort_order,
    title: sectionName(row.title),
  }));
  // Only top-level rows lay out the paper; a sub-question placed alongside its
  // passage is reached through the passage, not listed a second time.
  const topLevel = (placedResult.data ?? []).filter((row) => {
    const parent = parentOf.get(row.question_id);
    return parent === null || parent === undefined || !placedIds.has(parent);
  });
  const childrenOf = new Map<number, number[]>();
  for (const [id, parent] of [...parentOf.entries()].sort((a, b) => a[0] - b[0])) {
    if (parent !== null) childrenOf.set(parent, [...(childrenOf.get(parent) ?? []), id]);
  }
  const placed: PlacedQuestion[] = topLevel.map((row) => ({
    childIds: childrenOf.get(row.question_id) ?? [],
    isStimulus: typeOf.get(row.question_id) === "di_stimulus",
    questionId: row.question_id,
    sectionId: row.mock_section_id,
  }));

  return {
    attempt: {
      courseId: attempt.course_id,
      id: attempt.id,
      mockId: attempt.mock_id,
      proctored: attempt.proctored,
      score: attempt.score,
      startedAt: attempt.started_at,
      status: attempt.status === "submitted" ? "submitted" : "in_progress",
      submittedAt: attempt.submitted_at,
      submittedBy: attempt.submitted_by,
    },
    entered: (enteredResult.data ?? []).map((row) => ({
      sectionId: row.mock_section_id,
      startedAt: new Date(row.started_at),
      submittedAt: row.submitted_at ? new Date(row.submitted_at) : null,
    })),
    items: buildItems(sections, placed),
    mock: {
      durationMinutes: mockResult.data.duration_minutes,
      isTopicTest: mockResult.data.is_topic_test,
      negativeMarking: mockResult.data.negative_marking,
      negativeMarkingTypes: mockResult.data.negative_marking_types,
      proctoringEnabled: mockResult.data.proctoring_enabled,
      title: mockResult.data.title,
    },
    questions,
    responses: new Map(
      (responseResult.data ?? []).map((row) => [
        row.question_id,
        { answer: row.answer, isCorrect: row.is_correct, markedForReview: row.marked_for_review, marksAwarded: row.marks_awarded },
      ]),
    ),
    sections,
  };
}
