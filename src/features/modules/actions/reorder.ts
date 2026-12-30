"use server";

import { revalidatePath } from "next/cache";

import { requireRole } from "@/features/auth/guards";
import { parseIdList, planOrder } from "@/features/curriculum/curriculum";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

// Drag-to-reorder for a module's items, bound where it is used:
//
//   reorderModuleItemsAction.bind(null, moduleId)
//
// Same authorisation and shape as the course page's reorder actions: an admin,
// the module read through RLS, and the ids must be exactly the module's current
// items, so a stale page or a tampered post writes nothing. Returns whether it
// was saved; the list puts itself back when it was not.
export async function reorderModuleItemsAction(moduleId: number, ids: number[]): Promise<boolean> {
  await requireRole("admin");
  const order = parseIdList(ids);
  if (order === null || !Number.isSafeInteger(moduleId)) return false;

  const supabase = await createServerSupabaseClient();
  const { data: module } = await supabase.from("modules").select("id").eq("id", moduleId).maybeSingle();
  if (module === null) return false;

  const { data, error } = await supabase
    .from("curriculum_items")
    .select("id, sort_order")
    .eq("module_id", moduleId)
    .limit(2000);
  if (error) return false;

  const changes = planOrder((data ?? []).map((row) => ({ id: row.id as number, sortOrder: row.sort_order as number })), order);
  if (changes === null) return false;

  const results = await Promise.all(
    changes.map((change) =>
      supabase
        .from("curriculum_items")
        .update({ sort_order: change.sortOrder })
        .eq("id", change.id)
        .eq("module_id", moduleId)
        .select("id"),
    ),
  );
  // Also drops the pages the browser holds from before this order.
  revalidatePath(`/admin/modules/${moduleId}`);
  return results.every((result) => !result.error && (result.data ?? []).length === 1);
}
