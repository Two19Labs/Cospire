"use server";

import { requireRole } from "@/features/auth/guards";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { planVideoProgress } from "../video";

// The player reports its position every few seconds, for the programme the
// video was opened from. `item_progress_insert_own` and `_update_own` are the
// gate: the row must be the caller's, for a video item in that programme, which
// they hold. The length comes from `videos`, read through RLS,
// so the browser cannot claim a percent; it can only report a position.
export async function recordVideoProgressAction(
  courseId: number,
  itemId: number,
  positionSeconds: number,
): Promise<void> {
  const student = await requireRole("student");
  if (!Number.isSafeInteger(courseId) || courseId <= 0) return;
  if (!Number.isSafeInteger(itemId) || itemId <= 0 || !Number.isFinite(positionSeconds)) return;

  const supabase = await createServerSupabaseClient();
  const { data: item } = await supabase
    .from("curriculum_items")
    .select("ref_id")
    .eq("id", itemId)
    .eq("type", "video")
    .maybeSingle();
  if (!item) return;

  const [{ data: video }, { data: existing }] = await Promise.all([
    supabase.from("videos").select("duration_seconds").eq("id", item.ref_id as number).maybeSingle(),
    supabase
      .from("item_progress")
      .select("percent, completed, completed_at")
      .eq("student_id", student.id)
      .eq("course_id", courseId)
      .eq("item_id", itemId)
      .maybeSingle(),
  ]);
  if (!video) return;

  const current = existing as { completed: boolean; completed_at: string | null; percent: number } | null;
  const next = planVideoProgress(current, positionSeconds, video.duration_seconds as number | null);
  // Watching no longer ticks an item done: only "Complete and Continue" in the
  // subject screen writes completion. The player records position and percent
  // and leaves any existing completion (and its first completed_at) alone.
  await supabase.from("item_progress").upsert(
    {
      completed: current?.completed === true,
      completed_at: current?.completed_at ?? null,
      last_position: next.lastPosition,
      org_id: student.orgId,
      percent: next.percent,
      student_id: student.id,
      course_id: courseId,
      item_id: itemId,
    },
    { onConflict: "student_id,course_id,item_id" },
  );
}
