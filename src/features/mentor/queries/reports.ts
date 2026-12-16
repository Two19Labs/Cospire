import "server-only";

import { createServerSupabaseClient } from "@/shared/db/supabase/server";

export type ReportStage = "draft" | "released" | "to_write";

export interface ReportRow {
  completedAt: string;
  courseTitle: string;
  overallScore: number | null;
  releasedAt: string | null;
  reportId: number | null;
  runId: number;
  stage: ReportStage;
  studentId: string;
  studentName: string;
  templateId: number | null;
  templateName: string | null;
}

// ponytail: one read of the newest 300 completed processes, grouped in memory.
// A mentor has a few dozen students; paginate in SQL if one ever has hundreds.
const runLimit = 300;

// Every completed ARS process this mentor can see, with where its readiness
// report stands. No mentor filter: the policies on ars_process_runs and
// ars_reports already scope a mentor to their assigned students, and restating
// that here would be application code impersonating the access control.
export async function listReportRows(): Promise<ReportRow[]> {
  const supabase = await createServerSupabaseClient();
  const { data: runs, error } = await supabase
    .from("ars_process_runs")
    .select("id, course_id, student_id, completed_at")
    .not("completed_at", "is", null)
    .order("completed_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(runLimit);
  if (error) throw new Error(`Unable to load completed ARS processes: ${error.message}`);
  if (!runs?.length) return [];

  const courseIds = [...new Set(runs.map((row) => row.course_id))];
  const studentIds = [...new Set(runs.map((row) => row.student_id))];
  const [courses, students, reports, templates] = await Promise.all([
    supabase.from("courses").select("id, title").in("id", courseIds),
    supabase.from("profiles").select("id, name").in("id", studentIds),
    supabase.from("ars_reports").select("id, run_id, status, overall_score, released_at").in("run_id", runs.map((row) => row.id)),
    supabase.from("ars_report_templates").select("id, course_id, name").eq("is_active", true)
      .or(`course_id.in.(${courseIds.join(",")}),course_id.is.null`),
  ]);
  for (const result of [courses, students, reports, templates]) {
    if (result.error) throw new Error(`Unable to build the report list: ${result.error.message}`);
  }

  const courseName = new Map((courses.data ?? []).map((row) => [row.id, row.title]));
  const studentName = new Map((students.data ?? []).map((row) => [row.id, row.name]));
  const reportOf = new Map((reports.data ?? []).map((row) => [row.run_id, row]));
  const templateList = templates.data ?? [];

  return runs.map((run) => {
    const report = reportOf.get(run.id);
    const template = templateList.find((row) => row.course_id === run.course_id)
      ?? templateList.find((row) => row.course_id === null);
    return {
      completedAt: run.completed_at as string,
      courseTitle: courseName.get(run.course_id) ?? "Course",
      overallScore: report?.overall_score ?? null,
      releasedAt: report?.released_at ?? null,
      reportId: report?.id ?? null,
      runId: run.id,
      stage: !report ? "to_write" : report.status === "released" ? "released" : "draft",
      studentId: run.student_id,
      studentName: studentName.get(run.student_id) ?? "Student",
      templateId: template?.id ?? null,
      templateName: template?.name ?? null,
    };
  });
}
