import "server-only";

import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { groupPractice, type PracticeStudent } from "../practice-progress";

const pageSize = 20;

export interface PracticeSet extends ReturnType<typeof groupPractice> {
  courseId: number;
  courseTitle: string;
  mockId: number;
  moduleTitle: string | null;
  title: string;
}

// The database returns every student on the course to an admin, their own
// students to a mentor, and nothing to anybody else (`list_practice_progress`).
export async function listPracticeProgress(page: number): Promise<{ page: number; pageCount: number; sets: PracticeSet[] }> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("list_practice_progress", { p_limit: pageSize, p_offset: (page - 1) * pageSize });
  if (error) throw new Error(`Unable to list practice: ${error.message}`);
  const rows = data ?? [];
  return {
    page,
    pageCount: Math.max(page, Math.ceil((rows[0]?.total ?? 0) / pageSize)),
    sets: rows.map((row: { course_id: number; course_title: string; mock_id: number; module_title: string | null; students: unknown; title: string }) => ({
      ...groupPractice((row.students ?? []) as PracticeStudent[]),
      courseId: row.course_id,
      courseTitle: row.course_title,
      mockId: row.mock_id,
      moduleTitle: row.module_title,
      title: row.title,
    })),
  };
}
