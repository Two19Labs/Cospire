import "server-only";

import { notFound } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { mockPageSize } from "../mock-form";
import { parseQuestionRef } from "../question-id";
import { mergeTopicTestSections } from "../topic-test";

// D41. A draft is invisible to students; admins see both, labelled.
export type MockStatus = "draft" | "published";

// `mocks.status` arrives with migration `20261017100000`, and the check
// constraint admits only these two values. Narrowed here rather than asserted,
// so a row read before the migration is applied reads as published -- which is
// what every mock that exists today is -- instead of throwing.
function toMockStatus(value: unknown): MockStatus {
  return value === "draft" ? "draft" : "published";
}

export interface MockSummary {
  id: number;
  title: string;
  status: MockStatus;
  durationMinutes: number;
  maxAttempts: number;
  allowMobile: boolean;
  proctoringEnabled: boolean;
}

export interface MockCounts {
  sectionCount: number;
  questionCount: number;
  // How many attempts have been started, which is what v9's list counts.
  attemptCount: number;
}

export interface MockEditorValue {
  id: number;
  title: string;
  status: MockStatus;
  instructions: string;
  durationMinutes: number;
  negativeMarking: string;
  negativeMarkingTypes: string[];
  maxAttempts: number;
  allowMobile: boolean;
  proctoringEnabled: boolean;
  // A module topic test (owner, 2026-12-19): one untimed section, no
  // proctoring, no visible timer, published; edited in this same editor.
  isTopicTest: boolean;
  // The module holding this test item, when it is one, so the editor can return there.
  moduleId: number | null;
  // Marks per correct answer, per section (D19). Null keeps each question's own.
  sections: Array<{ id: number; title: string; durationMinutes: number | null; marks: number | null; questionIds: number[]; answerableCount: number; setCount: number; paperIds: number[] }>;
}

// PostgREST returns a many-to-one embed as an object, not a one-element array:
// `questions.section_id` points at one section. Reading it as an array left the
// picker's section column permanently "-". Both shapes are handled because the
// generated types describe the relationship, not the runtime payload, and one
// wrong guess here is silent.
function embeddedRow(value: unknown): unknown {
  return Array.isArray(value) ? value[0] : value;
}

function embeddedType(value: unknown): unknown {
  return (embeddedRow(value) as { type?: unknown } | null | undefined)?.type;
}

function embeddedName(value: unknown): string {
  const row = embeddedRow(value);
  const name = (row as { name?: unknown } | null | undefined)?.name;
  return typeof name === "string" && name.length > 0 ? name : "—";
}

export interface PickerQuestion {
  id: number;
  body: string;
  type: "mcq" | "mcq_multi" | "numerical" | "di_stimulus";
  topic: string;
  difficulty: string;
  marks: string;
  sectionName: string;
  childCount: number;
  // A DI stimulus with no sub-questions cannot go into a mock, and a question
  // archived after it was picked has to be removable from the one screen that
  // shows it. Both are offered, and both are refused selection.
  selectable: boolean;
  unselectableReason: string | null;
  archived: boolean;
}

function toPickerQuestion(
  row: { id: number; body: string; type: PickerQuestion["type"]; topic: string; difficulty: string; marks: number | string; question_sections: unknown; archived_at?: string | null },
  childCount: number,
): PickerQuestion {
  const archived = Boolean(row.archived_at);
  const childless = row.type === "di_stimulus" && childCount === 0;
  return {
    id: row.id,
    body: row.body,
    type: row.type,
    topic: row.topic,
    difficulty: row.difficulty,
    marks: String(row.marks),
    sectionName: embeddedName(row.question_sections),
    childCount,
    selectable: !archived && !childless,
    unselectableReason: archived ? "Archived" : childless ? "DI set with no sub-questions yet" : null,
    archived,
  };
}

async function countChildren(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  stimulusIds: number[],
): Promise<Map<number, number>> {
  const counts = new Map<number, number>();
  if (stimulusIds.length === 0) return counts;
  const { data, error } = await supabase
    .from("questions")
    .select("parent_id")
    .in("parent_id", stimulusIds)
    .is("archived_at", null);
  if (error) throw error;
  for (const child of data ?? []) {
    if (child.parent_id !== null) counts.set(child.parent_id, (counts.get(child.parent_id) ?? 0) + 1);
  }
  return counts;
}

async function countMocks(ids: number[]): Promise<Map<number, MockCounts>> {
  if (ids.length === 0) return new Map();
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("mocks")
    .select("id,mock_sections(id,mock_questions(questions(type))),attempts(count)")
    .in("id", ids);
  if (error) throw error;
  return new Map((data ?? []).map((row) => [row.id, {
    sectionCount: row.mock_sections.length,
    questionCount: row.mock_sections.reduce((total, section) => total + section.mock_questions.filter((question) => embeddedType(question.questions) !== "di_stimulus").length, 0),
    attemptCount: row.attempts[0]?.count ?? 0,
  }]));
}

export async function listMocks({
  page,
  search,
  status,
}: {
  page: number;
  search: string;
  status: MockStatus | null;
}): Promise<{ counts: Promise<Map<number, MockCounts>>; rows: MockSummary[]; page: number; pageCount: number }> {
  await requireRole("admin");
  const supabase = await createServerSupabaseClient();
  const from = (page - 1) * 25;
  let query = supabase
    .from("mocks")
    .select(
      "id,title,status,duration_minutes,max_attempts,allow_mobile,proctoring_enabled",
      { count: "exact" },
    )
    .eq("is_topic_test", false)
    .order("id", { ascending: false })
    .range(from, from + 24);
  if (search) query = query.ilike("title", `%${search}%`);
  if (status) query = query.eq("status", status);
  const { data, error, count } = await query;
  if (error) throw error;
  // Not awaited: the database checks access on every row it counts, seconds for
  // a few hundred questions, so the list is drawn first and the counts follow.
  const counts = countMocks((data ?? []).map((row) => row.id));
  counts.catch(() => {});
  return {
    counts,
    rows: (data ?? []).map((row) => ({
      id: row.id,
      title: row.title,
      status: toMockStatus(row.status),
      durationMinutes: row.duration_minutes,
      maxAttempts: row.max_attempts,
      allowMobile: row.allow_mobile,
      proctoringEnabled: row.proctoring_enabled,
    })),
    page,
    pageCount: Math.max(1, Math.ceil((count ?? 0) / 25)),
  };
}

// The message shown under the score after a first attempt; "" when there is none.
// A failed read throws: an empty box would delete the message on the next save.
export async function getMockMessage(mockId: number): Promise<string> {
  await requireRole("admin");
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.from("mock_messages").select("body").eq("mock_id", mockId).maybeSingle();
  if (error) throw error;
  return data?.body ?? "";
}

export async function getMock(mockId: number): Promise<MockEditorValue> {
  await requireRole("admin");
  const supabase = await createServerSupabaseClient();
  const [{ data, error }, placement] = await Promise.all([
    supabase
      .from("mocks")
      .select("id,title,status,instructions,duration_minutes,negative_marking,negative_marking_types,max_attempts,allow_mobile,proctoring_enabled,is_topic_test,mock_sections(id,title,duration_minutes,sort_order,marks,mock_questions(question_id,sort_order,questions(parent_id,type)))")
      .eq("id", mockId)
      .order("sort_order", { referencedTable: "mock_sections", ascending: true })
      .single(),
    supabase
      .from("curriculum_items")
      .select("module_id")
      .eq("type", "test")
      .eq("ref_id", mockId)
      .not("module_id", "is", null)
      .order("id")
      .limit(1)
      .maybeSingle(),
  ]);
  if (error || !data) notFound();
  const sections = data.mock_sections.map((section) => {
    const paper = [...section.mock_questions].sort((a, b) => a.sort_order - b.sort_order);
    const setCount = paper.filter((question) => question.questions?.type === "di_stimulus").length;
    return {
      id: section.id,
      title: section.title,
      durationMinutes: section.duration_minutes,
      marks: section.marks === null ? null : Number(section.marks),
      questionIds: paper.filter((question) => question.questions?.parent_id === null).map((question) => question.question_id),
      paperIds: paper.map((question) => question.question_id),
      answerableCount: paper.length - setCount,
      setCount,
    };
  });
  return {
    id: data.id,
    title: data.title,
    status: toMockStatus(data.status),
    instructions: data.instructions,
    durationMinutes: data.duration_minutes,
    negativeMarking: String(data.negative_marking),
    negativeMarkingTypes: data.negative_marking_types,
    maxAttempts: data.max_attempts,
    allowMobile: data.allow_mobile,
    proctoringEnabled: data.proctoring_enabled,
    isTopicTest: data.is_topic_test,
    moduleId: placement.data?.module_id === null || placement.data?.module_id === undefined ? null : Number(placement.data.module_id),
    sections: data.is_topic_test ? mergeTopicTestSections(sections) : sections,
  };
}

// `exclude`: the mock's own questions, left out in the query rather than after
// `.range()`, so a page is never short.
// The bank search is the question list's own: a `Q00042` is an id lookup,
// anything else matches the text; `sectionId` is the bank section.
export async function listPickerQuestions(page: number, exclude: number[] = [], filter: { search: string; sectionId: number | null } = { search: "", sectionId: null }): Promise<{ rows: PickerQuestion[]; page: number; pageCount: number }> {
  await requireRole("admin");
  const supabase = await createServerSupabaseClient();
  const from = (page - 1) * mockPageSize;
  let query = supabase
    .from("questions")
    .select("id,body,type,topic,difficulty,marks,question_sections(name)", { count: "exact" })
    .is("parent_id", null)
    .is("archived_at", null);
  if (exclude.length > 0) query = query.not("id", "in", `(${exclude.join(",")})`);
  const searchedId = parseQuestionRef(filter.search);
  if (searchedId !== null) query = query.eq("id", searchedId);
  else if (filter.search) query = query.ilike("body", `%${filter.search}%`);
  if (filter.sectionId) query = query.eq("section_id", filter.sectionId);
  const { data, error, count } = await query.order("id", { ascending: false }).range(from, from + mockPageSize - 1);
  if (error) throw error;
  const roots = data ?? [];
  const childCounts = await countChildren(supabase, roots.filter((row) => row.type === "di_stimulus").map((row) => row.id));
  // Childless DI sets are shown and refused rather than filtered out. Filtering
  // happened after `.range()` had already paged, so `pageCount` counted rows the
  // page then dropped and pages came up short.
  return {
    rows: roots.map((row) => toPickerQuestion(row, childCounts.get(row.id) ?? 0)),
    page,
    pageCount: Math.max(1, Math.ceil((count ?? 0) / mockPageSize)),
  };
}

// The questions already in this mock that the current picker page does not
// show, including archived ones. They are rendered as ordinary rows so a
// selection can be removed from the screen that refuses it; as hidden inputs
// they were re-posted on every save and an archived one locked the mock.
export async function listSelectedQuestions(ids: number[]): Promise<PickerQuestion[]> {
  if (ids.length === 0) return [];
  await requireRole("admin");
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("questions")
    .select("id,body,type,topic,difficulty,marks,archived_at,question_sections(name)")
    .in("id", ids)
    .is("parent_id", null)
    .order("id", { ascending: false });
  if (error) throw error;
  const roots = data ?? [];
  const childCounts = await countChildren(supabase, roots.filter((row) => row.type === "di_stimulus").map((row) => row.id));
  return roots.map((row) => toPickerQuestion(row, childCounts.get(row.id) ?? 0));
}
