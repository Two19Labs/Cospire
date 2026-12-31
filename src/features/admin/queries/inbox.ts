import "server-only";

import { listPendingCleanups } from "@/features/delete/queries/delete-preview";
import { formatQuestionId } from "@/features/question-bank/question-id";
import { countQuestions } from "@/features/question-bank/queries/count-questions";
import { listImportBatches } from "@/features/question-bank/queries/list-imports";
import { listReports } from "@/features/support/queries";
import { kindLabels, type ReportKind } from "@/features/support/support";
import { listEssaysToMark } from "@/features/test-engine/queries/essay-answers";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { allInBank, sortInbox, type InboxItem } from "../inbox";
import { loadActivityFlags } from "./activity-log";

// The Inbox reads, all through the admin's own session (RLS decides what
// comes back; nothing here uses the service role): imports with questions
// still to review, open help tickets and reported mistakes, students asking
// for another attempt at a mock, essays by students who have no mentor to mark
// them, account flags,
// questions more than five students answered and nobody got right, and deletions whose second half did not finish.
//
// Each source is capped by what it already reads (25 reports a kind, 100
// cleanups, 100 attempt requests, 25 questions, the newest 2,000 staged rows), which is more than an inbox shows.

const reportKinds: ReportKind[] = ["ticket", "mistake"];

function excerpt(text: string, max = 80): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}

// Whether a waiting import has nothing left to import: the same paper was
// uploaded twice and the other copy is in the bank. Compared with what was
// approved, not with the bank's text, because a question may have been
// corrected in the bank since.
// ponytail: finds the other copy by the paper's name. A renamed copy says
// nothing here; the import's Check step still compares every question.
export async function importIsInBank(batchId: string, sourceRef: string | null): Promise<boolean> {
  if (sourceRef === null) return false;
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("question_imports")
    .select("batch_id, status, parsed, question_id")
    .eq("source_ref", sourceRef);
  if (error) return false;
  return allInBank(
    data.filter((row) => row.batch_id === batchId && row.status === "pending_review").map((row) => row.parsed),
    data.filter((row) => row.status === "approved" && row.question_id !== null).map((row) => row.parsed),
  );
}

export async function loadInbox(orgId: number): Promise<InboxItem[]> {
  const supabase = await createServerSupabaseClient();
  const [batches, reports, flags, cleanups, unsolved, requests, essays, assigned] = await Promise.all([
    listImportBatches(),
    Promise.all(reportKinds.map((kind) => listReports(orgId, { kind, page: 1, status: "open" }))),
    loadActivityFlags(),
    listPendingCleanups(),
    supabase.rpc("questions_nobody_right"),
    supabase
      .from("attempt_requests")
      .select("id, created_at, mocks(title, max_attempts), courses(title), profiles!attempt_requests_student_fk(name, email)")
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(100),
    listEssaysToMark(),
    supabase.from("mentor_assignments").select("student_id"),
  ]);
  if (requests.error) throw new Error(`Unable to list attempt requests: ${requests.error.message}`);

  const items: InboxItem[] = [];

  for (const batch of batches) {
    if (batch.pending === 0) continue;
    items.push({
      at: batch.createdAt,
      detail: { approved: batch.approved, batchId: batch.batchId, kind: "import", pending: batch.pending, rejected: batch.rejected, sourceRef: batch.sourceRef },
      key: `import-${batch.batchId}`,
      subtitle: `${batch.sourceRef ?? "Pasted questions"} · ${batch.pending} waiting`,
      title: "Import to review",
    });
  }

  reports.forEach((list, index) => {
    const kind = reportKinds[index];
    for (const row of list.rows) {
      items.push({
        at: row.createdAt,
        detail: { comment: row.comment, id: row.id, kind, page: row.page, reporterEmail: row.reporterEmail, reporterName: row.reporterName },
        key: `${kind}-${row.id}`,
        subtitle: `${row.reporterName} · ${excerpt(row.comment)}`,
        title: kindLabels[kind],
      });
    }
  });

  const now = new Date().toISOString();
  for (const { flag, userEmail, userName } of flags) {
    items.push({
      at: flag.kind === "concurrent_sessions" ? flag.firstOverlapAt : now,
      detail: {
        flag: flag.kind,
        ips: flag.kind === "several_locations" ? flag.ips : [],
        kind: "flag",
        sessionCount: flag.kind === "concurrent_sessions" ? flag.sessionCount : 0,
        userEmail,
        userName,
      },
      key: `flag-${flag.kind}-${flag.userId}`,
      subtitle: `${userName} · ${flag.kind === "concurrent_sessions" ? "two sessions at once" : "several locations"}`,
      title: "Account flag",
    });
  }

  for (const cleanup of cleanups) {
    items.push({
      at: cleanup.createdAt,
      detail: { id: cleanup.id, kind: "cleanup", lastError: cleanup.lastError, resourceType: cleanup.resourceType },
      key: `cleanup-${cleanup.id}`,
      subtitle: `${cleanup.resourceType === "video" ? "Video" : "Document"} "${cleanup.resourceLabel}" · still stored`,
      title: "Deletion half done",
    });
  }

  for (const { courses, created_at: at, id, mocks, profiles } of requests.data as unknown as {
    courses: { title: string } | null;
    created_at: string;
    id: number;
    mocks: { max_attempts: number; title: string };
    profiles: { email: string; name: string };
  }[]) {
    items.push({
      at,
      detail: {
        allowed: mocks.max_attempts,
        courseTitle: courses?.title ?? null,
        id,
        kind: "attempt",
        mockTitle: mocks.title,
        studentEmail: profiles.email,
        studentName: profiles.name,
      },
      key: `attempt-${id}`,
      subtitle: `${profiles.name} · ${mocks.title}`,
      title: "Another attempt",
    });
  }

  // Everyone else's essays are in their mentor's inbox.
  const hasMentor = new Set((assigned.data ?? []).map((row) => row.student_id));
  for (const essay of essays.filter((row) => !hasMentor.has(row.studentId))) {
    items.push({
      at: essay.submittedAt,
      detail: { attemptId: essay.attemptId, kind: "essay", mockTitle: essay.mockTitle, studentName: essay.studentName },
      key: `essay-${essay.attemptId}`,
      subtitle: `${essay.studentName} · ${essay.mockTitle}`,
      title: "Essay to mark",
    });
  }

  // ponytail: no way to dismiss one. A question that is simply hard stays listed
  // until somebody gets it right; add a dismissal if that gets in the way.
  for (const row of unsolved.data ?? []) {
    items.push({
      at: row.last_answered,
      detail: { body: row.body, kind: "unsolved", questionId: row.question_id, students: row.students },
      key: `unsolved-${row.question_id}`,
      subtitle: `${formatQuestionId(row.question_id)} · ${row.students} ${row.students === 1 ? "student" : "students"} answered`,
      title: "Nobody got this right",
    });
  }

  return sortInbox(items);
}

export interface AdminTotals {
  attemptsThisWeek: number;
  courses: number;
  // Not shown as figures: they only decide which setup steps are done.
  grants: number;
  mocks: number;
  questions: number;
  students: number;
}

// The four figures along the top, plus two counts for the setup checklist.
// Head-only counts, so no rows travel.
export async function loadAdminTotals(): Promise<AdminTotals> {
  const supabase = await createServerSupabaseClient();
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const [students, courses, questions, attempts, mocks, grants] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student"),
    supabase.from("courses").select("id", { count: "exact", head: true }).eq("kind", "programme"),
    countQuestions(),
    supabase.from("attempts").select("id", { count: "exact", head: true }).gte("started_at", weekAgo),
    supabase.from("mocks").select("id", { count: "exact", head: true }),
    supabase.from("content_access").select("id", { count: "exact", head: true }),
  ]);
  return {
    attemptsThisWeek: attempts.count ?? 0,
    courses: courses.count ?? 0,
    grants: grants.count ?? 0,
    mocks: mocks.count ?? 0,
    questions,
    students: students.count ?? 0,
  };
}
