import "server-only";

import { createAdminSupabaseClient } from "@/shared/db/supabase/admin";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

// The essays in one submitted attempt, with what the student wrote and what has
// been awarded so far.
//
// **The attempt, the answers and the marks are read through the caller's own
// session**, so RLS alone decides who sees them. Only once RLS has returned the
// attempt is the paper it sits on read with the server key: a mentor may not
// read `mock_questions`, and read as themselves the paper came back empty, so
// no mentor was ever shown an essay to mark. Analytics reads papers the same way.
// There is no role check here and there must not be one -- a mentor
// who is not this student's mentor gets no rows because the database says so,
// not because this file remembered to ask (operating manual §1.2).
//
// It is read on one attempt's review screen only, so the whole essay text is
// fetched. Nothing else in analytics reads question bodies, which is why this
// is its own query rather than a widening of `readPapers`.

export interface EssayAnswer {
  // The awarded mark, or null while it is pending.
  awarded: number | null;
  markedAt: string | null;
  // What the essay is worth on this mock: the section's marks when the section
  // sets them, the question's own when it does not (decision D19).
  maxMarks: number;
  prompt: string;
  questionId: number;
  sectionTitle: string;
  // What the student wrote, or null when they left it blank.
  text: string | null;
  wordLimit: number | null;
}

export async function listEssayAnswers(attemptId: number): Promise<EssayAnswer[]> {
  const db = await createServerSupabaseClient();

  const { data: attempt, error: attemptError } = await db
    .from("attempts")
    .select("id, mock_id")
    .eq("id", attemptId)
    .eq("status", "submitted")
    .maybeSingle();
  if (attemptError) throw new Error(`Unable to read the attempt: ${attemptError.message}`);
  if (!attempt) return [];

  // Essays are standalone questions, so they are placed in `mock_questions`
  // directly: there is no stimulus to reach through.
  const { data: placed, error: placedError } = await createAdminSupabaseClient()
    .from("mock_questions")
    .select("question_id, sort_order, mock_sections(title, marks), questions!inner(id, body, marks, type, word_limit)")
    .eq("mock_id", attempt.mock_id)
    .eq("questions.type", "essay")
    .order("sort_order");
  if (placedError) throw new Error(`Unable to read the paper's essays: ${placedError.message}`);
  if (!placed?.length) return [];

  const questionIds = placed.map((row) => row.question_id as number);
  const [responses, marks] = await Promise.all([
    db.from("attempt_responses").select("question_id, answer").eq("attempt_id", attemptId).in("question_id", questionIds),
    db.from("essay_marks").select("question_id, marks, marked_at").eq("attempt_id", attemptId).in("question_id", questionIds),
  ]);
  if (responses.error) throw new Error(`Unable to read the essay answers: ${responses.error.message}`);
  if (marks.error) throw new Error(`Unable to read the awarded marks: ${marks.error.message}`);

  const answerOf = new Map(
    (responses.data ?? []).map((row) => {
      const answer = row.answer as { text?: unknown } | null;
      const text = answer && typeof answer.text === "string" ? answer.text : null;
      return [row.question_id as number, text !== null && text.trim() !== "" ? text : null];
    }),
  );
  const markOf = new Map(
    (marks.data ?? []).map((row) => [row.question_id as number, { at: row.marked_at as string, marks: Number(row.marks) }]),
  );

  return placed.map((row) => {
    const question = row.questions as unknown as { body: string; id: number; marks: number; word_limit: number | null };
    const section = row.mock_sections as unknown as { marks: number | null; title: string } | null;
    const mark = markOf.get(question.id) ?? null;
    return {
      awarded: mark ? mark.marks : null,
      markedAt: mark ? mark.at : null,
      maxMarks: section?.marks === null || section?.marks === undefined ? Number(question.marks) : Number(section.marks),
      prompt: question.body,
      questionId: question.id,
      sectionTitle: section?.title ?? "Essay",
      text: answerOf.get(question.id) ?? null,
      wordLimit: question.word_limit,
    };
  });
}

export interface EssayToMark {
  attemptId: number;
  mockTitle: string;
  studentId: string;
  studentName: string;
  submittedAt: string;
}

// Submitted attempts with a written essay nobody has marked, one row an attempt,
// for the inbox of whoever marks it. The caller's session again: a mentor gets
// their own students, an admin the organisation.
// ponytail: the newest 500 essays; page it if a cohort ever writes more at once.
export async function listEssaysToMark(): Promise<EssayToMark[]> {
  const db = await createServerSupabaseClient();
  const { data: written, error } = await db
    .from("attempt_responses")
    .select("attempt_id, question_id, answer, questions!inner(type), attempts!inner(mock_id, student_id, submitted_at, status)")
    .eq("questions.type", "essay")
    .eq("attempts.status", "submitted")
    .order("id", { ascending: false })
    .limit(500);
  if (error) throw new Error(`Unable to list the essays to mark: ${error.message}`);

  const answered = (written ?? []).filter((row) => {
    const text = (row.answer as { text?: unknown } | null)?.text;
    return typeof text === "string" && text.trim() !== "";
  });
  if (answered.length === 0) return [];

  const { data: marks, error: marksError } = await db
    .from("essay_marks")
    .select("attempt_id, question_id")
    .in("attempt_id", [...new Set(answered.map((row) => row.attempt_id))]);
  if (marksError) throw new Error(`Unable to read the awarded marks: ${marksError.message}`);
  const marked = new Set((marks ?? []).map((row) => `${row.attempt_id}:${row.question_id}`));

  const waiting = new Map<number, { mock_id: number; student_id: string; submitted_at: string }>();
  for (const row of answered) {
    if (!marked.has(`${row.attempt_id}:${row.question_id}`)) {
      waiting.set(row.attempt_id, row.attempts as unknown as { mock_id: number; student_id: string; submitted_at: string });
    }
  }
  if (waiting.size === 0) return [];

  const rows = [...waiting.values()];
  const [names, titles] = await Promise.all([
    db.from("profiles").select("id, name").in("id", [...new Set(rows.map((row) => row.student_id))]),
    createAdminSupabaseClient().from("mocks").select("id, title").in("id", [...new Set(rows.map((row) => row.mock_id))]),
  ]);
  if (names.error || titles.error) throw new Error("Unable to name the essays to mark.");
  const nameOf = new Map((names.data ?? []).map((row) => [String(row.id), String(row.name)]));
  const titleOf = new Map((titles.data ?? []).map((row) => [Number(row.id), String(row.title)]));
  return [...waiting].map(([attemptId, row]) => ({
    attemptId,
    mockTitle: titleOf.get(row.mock_id) ?? "Mock test",
    studentId: row.student_id,
    studentName: nameOf.get(row.student_id) ?? "Student",
    submittedAt: row.submitted_at,
  }));
}
