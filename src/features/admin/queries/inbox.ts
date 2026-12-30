import "server-only";

import { listPendingCleanups } from "@/features/delete/queries/delete-preview";
import type { StagedQuestion } from "@/features/question-bank/import-spec";
import { countQuestions } from "@/features/question-bank/queries/count-questions";
import { findDuplicates } from "@/features/question-bank/queries/find-duplicates";
import { listImportBatches } from "@/features/question-bank/queries/list-imports";
import { listReports } from "@/features/support/queries";
import { kindLabels, type ReportKind } from "@/features/support/support";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { allInBank, sortInbox, type InboxItem } from "../inbox";
import { loadActivityFlags } from "./activity-log";

// The Inbox reads, all through the admin's own session (RLS decides what
// comes back; nothing here uses the service role): imports with questions
// still to review, open help tickets and reported mistakes, account flags, and
// deletions whose second half did not finish.
//
// Each source is capped by what it already reads (25 reports a kind, 100
// cleanups, the newest 2,000 staged rows), which is more than an inbox shows.

const reportKinds: ReportKind[] = ["ticket", "mistake"];

function excerpt(text: string, max = 80): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}

// Whether a waiting import has nothing left to import: every pending question is
// already in the bank. Checked when the import is opened rather than trusting
// what was found at staging, because the same paper may have been approved from
// another import since. A check that cannot run says nothing.
export async function importIsInBank(batchId: string, pending: number): Promise<boolean> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("question_imports")
    .select("position, status, parsed")
    .eq("batch_id", batchId)
    .order("position");
  if (error) return false;
  const rows = (data ?? []).map((row) => ({
    parsed: (row.parsed ?? null) as StagedQuestion | null,
    pending: row.status === "pending_review",
    position: Number(row.position),
  }));
  const waiting = rows.filter((row) => row.pending);
  // An incomplete read must not claim the import is done.
  if (waiting.length !== pending || waiting.some((row) => row.parsed === null)) return false;
  try {
    // Decided rows go in too, so a repeat that points at one still finds that
    // row's own verdict.
    const verdicts = await findDuplicates(rows);
    return allInBank(waiting.map((row) => ({ position: row.position, verdict: verdicts.get(row.position) })));
  } catch {
    return false;
  }
}

export async function loadInbox(orgId: number): Promise<InboxItem[]> {
  const [batches, reports, flags, cleanups] = await Promise.all([
    listImportBatches(),
    Promise.all(reportKinds.map((kind) => listReports(orgId, { kind, page: 1, status: "open" }))),
    loadActivityFlags(),
    listPendingCleanups(),
  ]);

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
