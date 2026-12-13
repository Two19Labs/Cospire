import "server-only";

import { createServerSupabaseClient } from "@/shared/db/supabase/server";

export interface AdminProcessRow {
  courseId: number;
  courseTitle: string;
  roundCount: number;
  // Round names in the order students meet them, for the card's timeline.
  rounds: string[];
  studentCount: number;
}

export async function listAdminProcesses(): Promise<AdminProcessRow[]> {
  const supabase = await createServerSupabaseClient();
  // Only rows that are actually ARS processes. Before `courses.kind` existed
  // this listed every programme, so aptitude-prep content appeared here as
  // though it were an admission process with no rounds yet.
  const { data: courses, error } = await supabase
    .from("courses")
    .select("id, title")
    .eq("kind", "ars_process")
    .order("title")
    .limit(200);
  if (error) throw new Error(`Unable to load ARS programmes: ${error.message}`);
  if (!courses?.length) return [];

  const ids = courses.map((course) => course.id);
  // A round list for the timeline, and one counted query per process for the
  // student holding it. `head: true` asks Postgres for the aggregate count and
  // returns no rows, so the cost does not grow with the number of grants.
  const roundsResult = await supabase
    .from("ars_rounds")
    .select("course_id, name")
    .in("course_id", ids)
    .order("sort_order", { ascending: true })
    .order("id", { ascending: true });
  if (roundsResult.error) throw new Error(`Unable to count ARS rounds: ${roundsResult.error.message}`);

  const grantResults = await Promise.all(ids.map((id) =>
    supabase
      .from("content_access")
      .select("id", { count: "exact", head: true })
      .eq("resource_type", "course")
      .eq("resource_id", id),
  ));

  const rounds = new Map<number, string[]>();
  for (const round of roundsResult.data ?? []) {
    const list = rounds.get(round.course_id) ?? [];
    list.push(round.name);
    rounds.set(round.course_id, list);
  }

  const students = new Map<number, number>();
  grantResults.forEach((result, index) => {
    if (result.error) throw new Error(`Unable to count ARS students: ${result.error.message}`);
    students.set(ids[index]!, result.count ?? 0);
  });

  return courses.map((course) => {
    const names = rounds.get(course.id) ?? [];
    return {
      courseId: course.id,
      courseTitle: course.title,
      roundCount: names.length,
      rounds: names,
      studentCount: students.get(course.id) ?? 0,
    };
  });
}
