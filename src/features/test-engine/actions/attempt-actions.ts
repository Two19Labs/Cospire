"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { parseId } from "@/features/question-bank/list-params";
import { createAdminSupabaseClient } from "@/shared/db/supabase/admin";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import type { QuestionType } from "@/features/question-bank/question-input";

import { readAnswer } from "../answer";
import { attemptDeadline } from "../clock";
import { isPhone } from "../device";
import { nextSection, paperState } from "../paper";
import { getAttemptView, readOptions } from "../queries/attempt-view";
import { courseForPlainStart } from "../queries/student-mocks";
import { safeReturnTo, withQuery } from "../return-to";
import { scoreAndStore } from "../score-attempt";

function idFrom(formData: FormData, name: string): number | null {
  const raw = formData.get(name);
  return parseId(typeof raw === "string" ? raw : undefined);
}

// A topic test opened inline from the subject study screen carries a validated
// return path. Normal mocks post no returnTo, so their redirects are unchanged.
function returnToFrom(formData: FormData): string | null {
  return safeReturnTo(formData.get("returnTo"));
}

function backWithReturn(path: string, returnTo: string | null): string {
  return returnTo ? withQuery(path, "returnTo", returnTo) : path;
}

// Starting a mock. The database writes the clock, counts the attempts and
// refuses a phone where the mock bars one; this only decides what to tell the
// student. The device is read from the request here, on the server, and a phone
// attempt is marked unproctored for good (operating manual §1.5).
export async function startAttemptAction(formData: FormData): Promise<void> {
  const student = await requireRole("student");
  const mockId = idFrom(formData, "mockId");
  if (mockId === null) redirect("/student/mocks");
  // Started from a programme page: the attempt belongs to that programme.
  // `guard_attempt_write` refuses a programme that does not hold this mock or
  // that the student does not hold, so the id is checked, not trusted.
  let courseId = idFrom(formData, "courseId");
  const returnTo = returnToFrom(formData);
  const failPath = (reason: string) =>
    returnTo
      ? withQuery(returnTo, "testError", reason)
      : `/student/mocks/${mockId}/start?error=${reason}${courseId ? `&course=${courseId}` : ""}`;

  const phone = isPhone((await headers()).get("user-agent"), formData.get("touchDesktop") === "1");
  const supabase = await createServerSupabaseClient();

  // An attempt already open is resumed, whatever the limit says: a second
  // click, or a second tab, must land in the same paper.
  const { data: open } = await supabase
    .from("attempts")
    .select("id")
    .eq("mock_id", mockId)
    .eq("status", "in_progress")
    .maybeSingle();
  if (open) redirect(backWithReturn(`/student/attempts/${open.id}`, returnTo));

  // Nothing to answer would still use up one of the student's attempts.
  const { count: questions, error: countError } = await supabase
    .from("mock_questions")
    .select("question_id", { count: "exact", head: true })
    .eq("mock_id", mockId);
  if (!countError && questions === 0) redirect(failPath("empty"));

  // Started from the plain mock page (the Mock tests list keeps programme
  // tests too): with no direct grant the attempt belongs to the one programme
  // that holds the mock, as `guard_attempt_write` requires.
  if (courseId === null) {
    const resolved = await courseForPlainStart(student.id, mockId);
    if (resolved.kind !== "ok") redirect(failPath(resolved.kind === "choose" ? "choose" : "failed"));
    courseId = resolved.courseId;
  }

  const { data, error } = await supabase
    .from("attempts")
    .insert({ course_id: courseId, mock_id: mockId, org_id: student.orgId, proctored: !phone, student_id: student.id })
    .select("id")
    .single();

  if (error?.code === "23505") {
    // Opened in another tab between the check above and this insert.
    const { data: raced } = await supabase
      .from("attempts")
      .select("id")
      .eq("mock_id", mockId)
      .eq("status", "in_progress")
      .maybeSingle();
    if (raced) redirect(backWithReturn(`/student/attempts/${raced.id}`, returnTo));
  }
  if (error || !data) {
    // Told apart by the guard's own messages; anything else -- a revoked grant
    // refused by RLS, a network fault -- is a plain failure.
    const message = error?.message ?? "";
    const reason = message.startsWith("this mock does not allow attempts from a phone")
      ? "phone"
      : message.startsWith("this mock allows")
        ? "limit"
        : message.startsWith("this mock has not opened yet")
          ? "opens"
        : message.startsWith("start this test from its programme")
          ? "choose"
          : "failed";
    redirect(failPath(reason));
  }

  // A sectioned paper opens on its first section straight away, so the first
  // screen is a question rather than a button.
  const view = await getAttemptView(data.id);
  if (view) {
    const state = paperState(view.sections, view.entered, new Date(view.attempt.startedAt), view.mock.durationMinutes, new Date());
    if (state.kind === "enter") {
      await supabase.from("attempt_sections").insert({ attempt_id: data.id, mock_section_id: state.sectionId });
    }
  }
  redirect(backWithReturn(`/student/attempts/${data.id}`, returnTo));
}

// Save the answer on screen, then move. Every navigation button posts through
// here, so nothing typed is lost to a click, with or without JavaScript.
export async function saveAnswerAction(formData: FormData): Promise<void> {
  await requireRole("student");
  const attemptId = idFrom(formData, "attemptId");
  const questionId = idFrom(formData, "questionId");
  if (attemptId === null) redirect("/student/mocks");
  const back = `/student/attempts/${attemptId}`;
  const returnTo = returnToFrom(formData);
  const to = (path: string) => backWithReturn(path, returnTo);

  const view = await getAttemptView(attemptId);
  if (!view) redirect("/student/mocks");
  const question = questionId === null ? undefined : view.questions.get(questionId);
  const intent = String(formData.get("intent") ?? "");
  const goto = Number(formData.get("goto"));

  if (question && view.attempt.status === "in_progress") {
    const answer = intent === "clear" ? null : readAnswer(question, formData.getAll("answer").map(String));
    // "Mark for review and next" marks whatever the checkbox said.
    const review = intent === "review-next" || formData.get("review") === "on";
    if (answer === "invalid") {
      const number = view.items.find((item) => item.questionId === question.id)?.number ?? 1;
      redirect(to(`${back}?q=${number}&error=invalid`));
    }

    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.from("attempt_responses").upsert(
      {
        answer,
        attempt_id: attemptId,
        marked_for_review: review,
        question_id: question.id,
      },
      { onConflict: "attempt_id,question_id" },
    );
    // Refused by the database: the clock or the section ran out. The attempt
    // screen then shows what is actually still open.
    if (error) redirect(to(`${back}?error=closed`));
  }

  if (intent === "submit") redirect(to(`${back}?confirm=submit`));
  if (intent === "leave") redirect(to(`${back}?confirm=leave`));
  // The countdown reached zero: the answer on screen is saved (inside the
  // grace), and the page carries straight on.
  if (intent === "timeup") redirect(to(`${back}?auto=1`));
  if (intent === "review-next") {
    const following = Number(formData.get("next"));
    if (Number.isSafeInteger(following) && following > 0) redirect(to(`${back}?q=${following}`));
  }
  const current = Number(formData.get("current"));
  const target = Number.isSafeInteger(goto) && goto > 0 ? goto : Number.isSafeInteger(current) && current > 0 ? current : null;
  redirect(to(target ? `${back}?q=${target}` : back));
}

export type SaveResult = { ok: true } | { ok: false; reason: "closed" | "invalid" };

// The exam screen's background save: one answer, posted as it changes, with no
// navigation. The same rules as the form post above, because they are the
// database's: the student's own session writes, RLS returns the question only
// while it is on their open paper, and the clock triggers refuse anything after
// the deadline plus grace or outside the open section. Nothing the browser says
// about time is read. Arguments arrive from the client, so every one is
// checked here before use.
export async function saveResponseAction(
  attemptId: unknown,
  questionId: unknown,
  values: unknown,
  markedForReview: unknown,
): Promise<SaveResult> {
  await requireRole("student");
  if (
    typeof attemptId !== "number" ||
    !Number.isSafeInteger(attemptId) ||
    attemptId <= 0 ||
    typeof questionId !== "number" ||
    !Number.isSafeInteger(questionId) ||
    questionId <= 0 ||
    !Array.isArray(values) ||
    values.length > 26 ||
    !values.every((value) => typeof value === "string") ||
    typeof markedForReview !== "boolean"
  ) {
    return { ok: false, reason: "invalid" };
  }

  const supabase = await createServerSupabaseClient();
  const [{ data: attempt }, { data: question }] = await Promise.all([
    supabase.from("attempts").select("status").eq("id", attemptId).maybeSingle(),
    supabase.from("questions").select("type, options").eq("id", questionId).maybeSingle(),
  ]);
  if (!attempt || attempt.status !== "in_progress") return { ok: false, reason: "closed" };
  if (!question) return { ok: false, reason: "invalid" };

  const answer = readAnswer({ options: readOptions(question.options), type: question.type as QuestionType }, values as string[]);
  if (answer === "invalid") return { ok: false, reason: "invalid" };

  const { error } = await supabase
    .from("attempt_responses")
    .upsert(
      { answer, attempt_id: attemptId, marked_for_review: markedForReview, question_id: questionId },
      { onConflict: "attempt_id,question_id" },
    );
  return error ? { ok: false, reason: "closed" } : { ok: true };
}

// Leaving the current section early, or entering the next once it is over.
export async function nextSectionAction(formData: FormData): Promise<void> {
  await requireRole("student");
  const attemptId = idFrom(formData, "attemptId");
  if (attemptId === null) redirect("/student/mocks");
  const back = `/student/attempts/${attemptId}`;
  const returnTo = returnToFrom(formData);
  const to = (path: string) => backWithReturn(path, returnTo);

  const view = await getAttemptView(attemptId);
  if (!view || view.attempt.status !== "in_progress") redirect(to(back));

  const supabase = await createServerSupabaseClient();
  const state = paperState(view.sections, view.entered, new Date(view.attempt.startedAt), view.mock.durationMinutes, new Date());
  // The form names the section it was showing. A duplicate or stale post -- a
  // double click, a second tab -- finds the paper has already moved on and does
  // nothing, instead of leaving the next section unseen.
  const shown = idFrom(formData, "sectionId");
  const current = state.kind === "open" || state.kind === "enter" ? state.sectionId : null;
  if (shown === null || shown !== current) redirect(to(back));
  let target: number | null = null;
  if (state.kind === "open" && state.sectionId !== null) {
    await supabase
      .from("attempt_sections")
      .update({ submitted_at: new Date().toISOString() })
      .eq("attempt_id", attemptId)
      .eq("mock_section_id", state.sectionId);
    target = nextSection(view.sections, state.sectionId)?.id ?? null;
  } else if (state.kind === "enter") {
    target = state.sectionId;
  }
  if (target !== null) {
    await supabase.from("attempt_sections").insert({ attempt_id: attemptId, mock_section_id: target });
  }
  redirect(to(back));
}

// Submitting, by hand or because the countdown reached zero. After the paper's
// clock has run out the attempt is closed as the timer's, at the moment it ran
// out, rather than as the student's at whatever time they came back.
export async function submitAttemptAction(formData: FormData): Promise<void> {
  await requireRole("student");
  const attemptId = idFrom(formData, "attemptId");
  if (attemptId === null) redirect("/student/mocks");
  const back = `/student/attempts/${attemptId}`;
  const returnTo = returnToFrom(formData);
  const to = (path: string) => backWithReturn(path, returnTo);

  // Read through the student's own session: this is the ownership check that
  // every server-key write below relies on.
  const view = await getAttemptView(attemptId);
  if (!view) redirect("/student/mocks");

  if (view.attempt.status === "in_progress") {
    const started = new Date(view.attempt.startedAt);
    const deadline = attemptDeadline(started, view.mock.durationMinutes);
    const state = paperState(view.sections, view.entered, started, view.mock.durationMinutes, new Date());
    if (state.kind === "over" && Date.now() > deadline.getTime()) {
      await createAdminSupabaseClient()
        .from("attempts")
        .update({ status: "submitted", submitted_at: deadline.toISOString(), submitted_by: "timer" })
        .eq("id", attemptId)
        .eq("status", "in_progress");
    } else {
      const supabase = await createServerSupabaseClient();
      await supabase.from("attempts").update({ status: "submitted" }).eq("id", attemptId).eq("status", "in_progress");
    }
  }

  // Re-read: a failed close must not be scored or reported as done.
  const closed = await getAttemptView(attemptId);
  if (!closed || closed.attempt.status !== "submitted") redirect(to(`${back}?error=submit`));
  await scoreAndStore(attemptId);
  redirect(to(back));
}
