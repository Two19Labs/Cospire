import "server-only";

import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import type { CourseSchedule } from "../schedule";

const columns = "course_id, table_text, file_path, file_name";

function toSchedule(row: { file_name: string | null; file_path: string | null; table_text: string | null }): CourseSchedule {
  return { fileName: row.file_name, filePath: row.file_path, tableText: row.table_text };
}

// One course's schedule, or null. RLS decides who may read it.
export async function getSchedule(courseId: number): Promise<CourseSchedule | null> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.from("course_schedules").select(columns).eq("course_id", courseId).maybeSingle();
  if (error) throw new Error(`Unable to read the schedule: ${error.message}`);
  return data ? toSchedule(data) : null;
}

// The courses the signed-in mentor's students are on, each with its schedule.
export async function listMentorSchedules(): Promise<{ courseId: number; schedule: CourseSchedule | null; title: string }[]> {
  const supabase = await createServerSupabaseClient();
  const [courses, schedules] = await Promise.all([
    supabase.rpc("list_schedule_courses"),
    supabase.from("course_schedules").select(columns).limit(200),
  ]);
  if (courses.error) throw new Error(`Unable to list courses: ${courses.error.message}`);
  if (schedules.error) throw new Error(`Unable to list schedules: ${schedules.error.message}`);
  return (courses.data as { course_id: number; title: string }[]).map((course) => {
    const row = schedules.data.find((schedule) => schedule.course_id === course.course_id);
    return { courseId: course.course_id, schedule: row ? toSchedule(row) : null, title: course.title };
  });
}
