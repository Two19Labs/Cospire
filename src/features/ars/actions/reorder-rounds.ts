"use server";

import { revalidatePath } from "next/cache";

import { requireRole } from "@/features/auth/guards";
import { parseIdList, planOrder } from "@/features/curriculum/curriculum";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

// The drag handle on the process page (v9 `a-ars-mu`): the rounds in the order
// an admin drops them. Returns `true` once every moved row is saved, so the
// list keeps the new order; `false` sends it back to the saved order.
//
// Written through the signed-in admin's own client, never the secret key, so
// `ars_rounds_update_admin` still decides who may write and to which
// organisation. One statement per moved row, as the curriculum reorder does,
// because `sort_order` is renumbered so a half-finished write is still a valid
// order with ties broken on id.
export async function reorderRoundsAction(courseId: number, ids: number[]): Promise<boolean> {
  await requireRole("admin");
  if (!Number.isSafeInteger(courseId) || courseId <= 0) return false;

  const order = parseIdList(ids, 500);
  if (order === null) return false;

  const supabase = await createServerSupabaseClient();

  // The process must be visible to this admin; RLS filters another
  // organisation's course to no row.
  const { data: course } = await supabase
    .from("courses")
    .select("id")
    .eq("id", courseId)
    .maybeSingle();
  if (!course) return false;

  const { data: rows, error } = await supabase
    .from("ars_rounds")
    .select("id, sort_order")
    .eq("course_id", courseId)
    .limit(500);
  if (error) return false;

  const changes = planOrder(
    (rows ?? []).map((row) => ({
      id: row.id as number,
      sortOrder: row.sort_order as number,
    })),
    order,
  );
  if (changes === null) return false;

  const results = await Promise.all(
    changes.map((change) =>
      supabase
        .from("ars_rounds")
        .update({ sort_order: change.sortOrder })
        .eq("id", change.id)
        .eq("course_id", courseId)
        .select("id"),
    ),
  );

  const ok = results.every((result) => !result.error && (result.data ?? []).length === 1);
  if (ok) revalidatePath(`/admin/ars/${courseId}`);
  return ok;
}
