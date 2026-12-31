import "server-only";

import { paperClient } from "@/features/analytics/queries/load";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

export const studentsPageSize = 25;

export interface StudentRow {
  // Titles of the courses and ARS processes, for the college logos.
  arsTitles: string[];
  courseTitles: string[];
  arsDone: number;
  arsTotal: number;
  arsWaiting: number;
  courseCount: number;
  email: string;
  id: string;
  lastMock: { at: string; attemptId: number; proctored: boolean; score: number | null } | null;
  name: string;
}

export interface StudentPage {
  page: number;
  pageCount: number;
  rows: StudentRow[];
  total: number;
}

export interface JourneyRound {
  dueAt: string | null;
  late: boolean;
  name: string;
  roundId: number;
  status: "draft" | "reviewed" | "submitted" | null;
  submissionId: number | null;
}

export interface Journey {
  courseId: number;
  reportId: number | null;
  reportStage: "draft" | "released" | null;
  rounds: JourneyRound[];
  runCompleted: boolean;
  title: string;
}

export interface StudentDetail {
  attempts: Array<{ id: number; mockTitle: string; proctored: boolean; score: number | null; submittedAt: string }>;
  courses: Array<{ id: number; itemsDone: number; title: string }>;
  email: string;
  id: string;
  journeys: Journey[];
  name: string;
}

// Anything but letters, digits and a few name/email characters is dropped, so
// the term can sit inside a PostgREST `or` filter without altering it.
export function cleanSearch(raw: string | string[] | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return (value ?? "").replace(/[^\p{L}\p{N} .@_+-]/gu, "").trim().slice(0, 60);
}

// No mentor filter below: `mentor_assignments` and the student's own tables are
// scoped by their policies, so a mentor reads their students and nobody else.
// A student id from the URL that is not assigned to this mentor finds nothing.
// ponytail: the assigned ids ride in one `in` filter, so a mentor is capped at 150
// students (the whole platform is sized for 100 users). Page through
// mentor_assignments in SQL if that ever changes.
export async function listMyStudents({ page, q }: { page: number; q: string }): Promise<StudentPage> {
  const supabase = await createServerSupabaseClient();
  const { data: assigned, error: assignedError } = await supabase.from("mentor_assignments").select("student_id").limit(150);
  if (assignedError) throw new Error(`Unable to load your students: ${assignedError.message}`);
  const ids = (assigned ?? []).map((row) => row.student_id);
  if (!ids.length) return { page, pageCount: 1, rows: [], total: 0 };

  const from = (page - 1) * studentsPageSize;
  let query = supabase.from("profiles").select("id, name, email", { count: "exact" })
    .in("id", ids).eq("role", "student").eq("status", "active");
  if (q) query = query.or(`name.ilike.%${q}%,email.ilike.%${q}%`);
  const { count, data: students, error } = await query
    .order("name").order("id").range(from, from + studentsPageSize - 1);
  if (error) throw new Error(`Unable to load your students: ${error.message}`);
  const total = count ?? students?.length ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / studentsPageSize));
  if (!students?.length) return { page, pageCount, rows: [], total };

  const pageIds = students.map((row) => row.id);
  const [grants, submissions, attempts] = await Promise.all([
    supabase.from("content_access").select("student_id, resource_id").eq("resource_type", "course").in("student_id", pageIds),
    supabase.from("ars_submissions").select("student_id, round_id, status").in("status", ["submitted", "reviewed"]).in("student_id", pageIds),
    supabase.from("attempts").select("id, student_id, score, proctored, submitted_at").eq("status", "submitted")
      .in("student_id", pageIds).order("submitted_at", { ascending: false }).limit(300),
  ]);
  for (const result of [grants, submissions, attempts]) {
    if (result.error) throw new Error(`Unable to load your students: ${result.error.message}`);
  }

  const courseIds = [...new Set((grants.data ?? []).map((row) => row.resource_id))];
  const [courses, rounds] = courseIds.length
    ? await Promise.all([
        supabase.from("courses").select("id, kind, title").in("id", courseIds),
        supabase.from("ars_rounds").select("id, course_id").in("course_id", courseIds),
      ])
    : [{ data: [], error: null }, { data: [], error: null }];
  if (courses.error || rounds.error) throw new Error("Unable to load your students.");

  const arsCourses = new Set((courses.data ?? []).filter((row) => row.kind === "ars_process").map((row) => row.id));
  const titleOf = new Map((courses.data ?? []).map((row) => [row.id, row.title]));
  const titlesOf = (ids: number[]) => ids.map((id) => titleOf.get(id)).filter((title): title is string => !!title);
  const roundsOf = new Map<number, number[]>();
  for (const round of rounds.data ?? []) roundsOf.set(round.course_id, [...(roundsOf.get(round.course_id) ?? []), round.id]);

  return {
    page,
    pageCount,
    rows: students.map((student): StudentRow => {
      const mine = (grants.data ?? []).filter((row) => row.student_id === student.id).map((row) => row.resource_id);
      const arsRounds = new Set(mine.filter((id) => arsCourses.has(id)).flatMap((id) => roundsOf.get(id) ?? []));
      const handedIn = (submissions.data ?? []).filter((row) => row.student_id === student.id && arsRounds.has(row.round_id));
      const last = (attempts.data ?? []).find((row) => row.student_id === student.id);
      return {
        arsTitles: titlesOf(mine.filter((id) => arsCourses.has(id))),
        courseTitles: titlesOf(mine.filter((id) => !arsCourses.has(id))),
        arsDone: new Set(handedIn.map((row) => row.round_id)).size,
        arsTotal: arsRounds.size,
        arsWaiting: handedIn.filter((row) => row.status === "submitted").length,
        courseCount: mine.filter((id) => !arsCourses.has(id)).length,
        email: student.email,
        id: student.id,
        lastMock: last ? { at: last.submitted_at as string, attemptId: last.id, proctored: last.proctored, score: last.score === null ? null : Number(last.score) } : null,
        name: student.name,
      };
    }),
    total,
  };
}

export async function getMyStudent(id: string): Promise<StudentDetail | null> {
  const supabase = await createServerSupabaseClient();
  // `role = student` matters: the mentor can read their own profile too.
  const { data: student, error } = await supabase.from("profiles").select("id, name, email").eq("id", id).eq("role", "student").maybeSingle();
  if (error) throw new Error(`Unable to load this student: ${error.message}`);
  if (!student) return null;

  const [grants, attempts, progress, runs, submissions] = await Promise.all([
    supabase.from("content_access").select("resource_id").eq("resource_type", "course").eq("student_id", id),
    supabase.from("attempts").select("id, mock_id, score, proctored, submitted_at").eq("status", "submitted")
      .eq("student_id", id).order("submitted_at", { ascending: false }).limit(20),
    supabase.from("item_progress").select("course_id").eq("completed", true).eq("student_id", id).limit(5000),
    supabase.from("ars_process_runs").select("id, course_id, completed_at").eq("student_id", id),
    supabase.from("ars_submissions").select("id, round_id, status, attempt_no, submitted_late").eq("student_id", id).order("attempt_no"),
  ]);
  for (const result of [grants, attempts, progress, runs, submissions]) {
    if (result.error) throw new Error(`Unable to load this student: ${result.error.message}`);
  }

  // Mentors cannot read `mocks`. Only the titles of papers RLS has already shown
  // them an attempt of are looked up, the same way analytics does it.
  const mockIds = [...new Set((attempts.data ?? []).map((row) => row.mock_id))];
  const titles = await (await paperClient("mentor")).from("mocks").select("id, title").in("id", mockIds);
  if (titles.error) throw new Error(`Unable to load this student's mocks: ${titles.error.message}`);
  const mockTitles = new Map((titles.data ?? []).map((row) => [Number(row.id), String(row.title)]));

  const courseIds = [...new Set((grants.data ?? []).map((row) => row.resource_id))];
  const [courses, rounds, reports] = courseIds.length
    ? await Promise.all([
        supabase.from("courses").select("id, title, kind, sort_order").in("id", courseIds).order("sort_order").order("id"),
        supabase.from("ars_rounds").select("id, course_id, name, due_at").in("course_id", courseIds).order("sort_order").order("id"),
        supabase.from("ars_reports").select("id, run_id, status").in("run_id", (runs.data ?? []).map((row) => row.id)),
      ])
    : [{ data: [], error: null }, { data: [], error: null }, { data: [], error: null }];
  if (courses.error || rounds.error || reports.error) throw new Error("Unable to load this student.");

  // The latest attempt per round wins (rows arrive ordered by attempt_no).
  const latest = new Map<number, NonNullable<typeof submissions.data>[number]>();
  for (const row of submissions.data ?? []) latest.set(row.round_id, row);
  const done = new Map<number, number>();
  for (const row of progress.data ?? []) done.set(row.course_id, (done.get(row.course_id) ?? 0) + 1);

  const journeys: Journey[] = (courses.data ?? []).filter((row) => row.kind === "ars_process").map((course) => {
    const run = (runs.data ?? []).find((row) => row.course_id === course.id);
    const report = run ? (reports.data ?? []).find((row) => row.run_id === run.id) : undefined;
    return {
      courseId: course.id,
      reportId: report?.id ?? null,
      reportStage: report ? (report.status === "released" ? "released" : "draft") : null,
      rounds: (rounds.data ?? []).filter((row) => row.course_id === course.id).map((round) => {
        const sub = latest.get(round.id);
        return {
          dueAt: round.due_at,
          late: sub?.submitted_late === true,
          name: round.name,
          roundId: round.id,
          status: (sub?.status as JourneyRound["status"] | undefined) ?? null,
          submissionId: sub?.id ?? null,
        };
      }),
      runCompleted: Boolean(run?.completed_at),
      title: course.title,
    };
  });

  return {
    attempts: (attempts.data ?? []).map((row) => ({
      id: row.id, mockTitle: mockTitles.get(row.mock_id) ?? "Mock test", proctored: row.proctored, score: row.score === null ? null : Number(row.score), submittedAt: row.submitted_at as string,
    })),
    courses: (courses.data ?? []).filter((row) => row.kind !== "ars_process").map((row) => ({ id: row.id, itemsDone: done.get(row.id) ?? 0, title: row.title })),
    email: student.email,
    id: student.id,
    journeys,
    name: student.name,
  };
}
