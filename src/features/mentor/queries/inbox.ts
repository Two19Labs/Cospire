import "server-only";

import { listMentorSubmissions, listOfflineRoundsToRecord } from "@/features/ars-review/queries/mentor-submissions";

import { listEssaysToMark } from "@/features/test-engine/queries/essay-answers";

import { mergeInbox, type InboxItem } from "../inbox";

import { listReportRows } from "./reports";

// What is waiting on this mentor, newest first. Every read goes through the
// mentor's own session, so RLS has already limited it to their students.
export async function loadInbox(): Promise<InboxItem[]> {
  const [submissions, offline, reports, essays] = await Promise.all([
    listMentorSubmissions(),
    listOfflineRoundsToRecord(),
    listReportRows(),
    listEssaysToMark(),
  ]);

  return mergeInbox(
    essays.map((row): InboxItem => ({
      at: row.submittedAt,
      attemptId: row.attemptId,
      course: row.mockTitle,
      kind: "essay",
      late: false,
      studentId: row.studentId,
      studentName: row.studentName,
      title: "Essay to mark",
    })),
    submissions.filter((row) => row.status === "submitted").map((row): InboxItem => ({
      at: Number.isNaN(Date.parse(row.submittedAt)) ? null : row.submittedAt,
      attemptNo: row.attemptNo,
      course: row.courseTitle,
      id: row.id,
      kind: "submission",
      late: row.isLate,
      studentId: row.studentId,
      studentName: row.studentName,
      title: row.roundName,
    })),
    offline.map((row): InboxItem => ({
      at: null,
      course: row.courseTitle,
      kind: "outcome",
      late: false,
      roundId: row.roundId,
      studentId: row.studentId,
      studentName: row.studentName,
      title: row.roundName,
    })),
    reports.filter((row) => row.stage !== "released").map((row): InboxItem => ({
      at: row.completedAt,
      course: row.courseTitle,
      kind: "report",
      late: false,
      reportId: row.reportId,
      runId: row.runId,
      studentId: row.studentId,
      studentName: row.studentName,
      templateId: row.templateId,
      templateName: row.templateName,
      title: "Readiness report",
    })),
  );
}
