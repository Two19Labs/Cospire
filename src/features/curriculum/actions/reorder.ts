"use server";

import { revalidatePath } from "next/cache";

import { requireRole } from "@/features/auth/guards";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { parseIdList, planOrder } from "../curriculum";

// Drag-to-reorder for the course page. Each takes the whole new order of ONE
// list and returns whether it was saved; the page's SortableList puts the list
// back when it is not. They are bound to their context where they are used:
//
//   reorderSectionItemsAction.bind(null, courseId, sectionId)
//
// Authorisation is the same as the Up/Down actions they replace: an admin
// (`requireRole`), the section read through RLS under the course in the URL, and
// RLS on the update itself. The ids must be exactly the list's current ids
// (`planOrder`), so a stale page or a tampered post writes nothing.
//
// Not transactional, on purpose: see `planMove` in ../curriculum. A partial write
// still leaves a readable order, and the next reorder renumbers it.

type Client = Awaited<ReturnType<typeof createServerSupabaseClient>>;

async function sectionInCourse(supabase: Client, courseId: number, sectionId: number): Promise<boolean> {
  const { data } = await supabase
    .from("sections")
    .select("id")
    .eq("id", sectionId)
    .eq("course_id", courseId)
    .maybeSingle();
  return data !== null;
}

// The curriculum items directly in a subject, or the tests in the full mocks.
export async function reorderSectionItemsAction(courseId: number, sectionId: number, ids: number[]): Promise<boolean> {
  await requireRole("admin");
  const order = parseIdList(ids);
  if (order === null || !Number.isSafeInteger(courseId) || !Number.isSafeInteger(sectionId)) return false;

  const supabase = await createServerSupabaseClient();
  if (!(await sectionInCourse(supabase, courseId, sectionId))) return false;

  const { data, error } = await supabase
    .from("curriculum_items")
    .select("id, sort_order")
    .eq("section_id", sectionId)
    .limit(2000);
  if (error) return false;

  const changes = planOrder((data ?? []).map((row) => ({ id: row.id as number, sortOrder: row.sort_order as number })), order);
  if (changes === null) return false;

  const results = await Promise.all(
    changes.map((change) =>
      supabase.from("curriculum_items").update({ sort_order: change.sortOrder }).eq("id", change.id).eq("section_id", sectionId).select("id"),
    ),
  );
  // Also drops the pages the browser holds from before this order.
  revalidatePath(`/admin/courses/${courseId}`);
  return results.every((result) => !result.error && (result.data ?? []).length === 1);
}

// The modules attached to a subject. Ids are module ids.
export async function reorderSectionModulesAction(courseId: number, sectionId: number, ids: number[]): Promise<boolean> {
  await requireRole("admin");
  const order = parseIdList(ids);
  if (order === null || !Number.isSafeInteger(courseId) || !Number.isSafeInteger(sectionId)) return false;

  const supabase = await createServerSupabaseClient();
  if (!(await sectionInCourse(supabase, courseId, sectionId))) return false;

  const { data, error } = await supabase
    .from("section_modules")
    .select("module_id, sort_order")
    .eq("section_id", sectionId)
    .limit(2000);
  if (error) return false;

  const changes = planOrder((data ?? []).map((row) => ({ id: row.module_id as number, sortOrder: row.sort_order as number })), order);
  if (changes === null) return false;

  const results = await Promise.all(
    changes.map((change) =>
      supabase.from("section_modules").update({ sort_order: change.sortOrder }).eq("section_id", sectionId).eq("module_id", change.id).select("module_id"),
    ),
  );
  // Also drops the pages the browser holds from before this order.
  revalidatePath(`/admin/courses/${courseId}`);
  return results.every((result) => !result.error && (result.data ?? []).length === 1);
}
