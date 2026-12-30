import "server-only";

import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { askAtPercent, type ClassRating } from "../rating";

// The signed-in student's own rating of one recording, and whether enough of
// it is watched to ask for one.
export async function getMyClassRating(courseId: number, itemId: number): Promise<{ ask: boolean; rating: ClassRating | null }> {
  const supabase = await createServerSupabaseClient();
  const [progress, rating] = await Promise.all([
    supabase.from("item_progress").select("percent, completed").eq("course_id", courseId).eq("item_id", itemId).maybeSingle(),
    supabase.from("class_ratings").select("stars, comment").eq("course_id", courseId).eq("item_id", itemId).maybeSingle(),
  ]);
  return {
    ask: progress.data?.completed === true || (progress.data?.percent ?? 0) >= askAtPercent,
    rating: rating.data ? { comment: rating.data.comment, stars: rating.data.stars } : null,
  };
}

export interface ClassRatingRow {
  classTitle: string;
  comment: string | null;
  courseTitle: string;
  ratedAt: string;
  stars: number;
  studentEmail: string;
  studentName: string;
}

export interface ClassRatingPage {
  page: number;
  pageCount: number;
  rows: ClassRatingRow[];
}

const pageSize = 25;

// Newest first. The database returns every rating to an admin, their own
// students' to a mentor, and nothing to anybody else (`list_class_ratings`).
export async function listClassRatings(page: number): Promise<ClassRatingPage> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("list_class_ratings", { p_limit: pageSize, p_offset: (page - 1) * pageSize });
  if (error) throw new Error(`Unable to list class ratings: ${error.message}`);
  const rows = data ?? [];
  return {
    page,
    pageCount: Math.max(page, Math.ceil((rows[0]?.total ?? 0) / pageSize)),
    rows: rows.map((row: { class_title: string; comment: string | null; course_title: string; rated_at: string; stars: number; student_email: string; student_name: string }) => ({
      classTitle: row.class_title,
      comment: row.comment,
      courseTitle: row.course_title,
      ratedAt: row.rated_at,
      stars: row.stars,
      studentEmail: row.student_email,
      studentName: row.student_name,
    })),
  };
}
