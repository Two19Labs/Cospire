"use server";

import { requireRole } from "@/features/auth/guards";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { parseRating, type ClassRating } from "../rating";

export type RateClassState = { error: "failed" | "stars" } | { rating: ClassRating };

// The database decides whether this student may rate this recording
// (`class_ratings_insert_own`). Nothing is revalidated on purpose: a fresh
// render would hand the player a new address and restart the video.
export async function rateClassAction(_previous: RateClassState | null, formData: FormData): Promise<RateClassState> {
  const student = await requireRole("student");
  const courseId = Number(formData.get("courseId"));
  const itemId = Number(formData.get("itemId"));
  const rating = parseRating(formData.get("stars"), formData.get("comment"));
  if (!rating) return { error: "stars" };
  if (!Number.isSafeInteger(courseId) || !Number.isSafeInteger(itemId)) return { error: "failed" };

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("class_ratings")
    .upsert(
      { ...rating, course_id: courseId, item_id: itemId, org_id: student.orgId, student_id: student.id },
      { onConflict: "student_id,course_id,item_id" },
    );
  return error ? { error: "failed" } : { rating };
}
