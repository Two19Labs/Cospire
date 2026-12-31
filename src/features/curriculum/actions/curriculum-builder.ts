"use server";

import { revalidatePath } from "next/cache";

import type { ActionState } from "@/shared/ui/action-state";

import { requireRole } from "@/features/auth/guards";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { canHoldItem } from "@/features/modules/attachments";

import { appendCurriculumItem } from "../append-item";
import {
  curriculumMessages,
  nextSortOrder,
  normaliseBody,
  normaliseTitle,
  parseDirection,
  parseItemType,
  parsePositiveId,
  planMove,
  type CurriculumMessage,
} from "../curriculum";

// The curriculum builder's writes. Thin on purpose: RLS decides who may write
// (`*_insert_admin` and friends), the triggers refuse a section on an ARS
// process and an item naming another organisation's document or mock, and the
// check constraints refuse a malformed text item. None of that is restated
// here beyond turning bad input into a sentence.

function finish(courseId: number, message: CurriculumMessage): ActionState {
  revalidatePath(`/admin/courses/${courseId}`);
  return curriculumMessages[message].error ? { error: message } : { notice: message };
}

async function start(formData: FormData) {
  const admin = await requireRole("admin");
  const courseId = parsePositiveId(formData.get("courseId"));
  return { admin, courseId, supabase: await createServerSupabaseClient() };
}

async function applyMove(
  table: "sections" | "curriculum_items",
  rows: { id: number; sort_order: number }[],
  id: number,
  direction: "up" | "down",
): Promise<boolean> {
  const supabase = await createServerSupabaseClient();
  const changes = planMove(
    rows.map((row) => ({ id: row.id, sortOrder: row.sort_order })),
    id,
    direction,
  );
  // Sequential and not in one transaction: see planMove for why a partial
  // write still leaves a valid order.
  for (const change of changes) {
    const { data, error } = await supabase
      .from(table)
      .update({ sort_order: change.sortOrder })
      .eq("id", change.id)
      .select("id");
    if (error || (data ?? []).length !== 1) return false;
  }
  return true;
}

export async function addSectionAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const { admin, courseId, supabase } = await start(formData);
  if (courseId === null) return { error: "invalid-request" };
  const title = normaliseTitle(formData.get("title"));
  if (title === null) return finish(courseId, "section-failed");

  const { data: existing } = await supabase
    .from("sections")
    .select("id, sort_order")
    .eq("course_id", courseId)
    .limit(200);

  const { error } = await supabase.from("sections").insert({
    course_id: courseId,
    org_id: admin.orgId,
    sort_order: nextSortOrder(
      (existing ?? []).map((row) => ({ id: row.id as number, sortOrder: row.sort_order as number })),
    ),
    title,
  });
  return finish(courseId, error ? "section-failed" : "section-added");
}

export async function renameSectionAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const { courseId, supabase } = await start(formData);
  if (courseId === null) return { error: "invalid-request" };
  const sectionId = parsePositiveId(formData.get("sectionId"));
  const title = normaliseTitle(formData.get("title"));
  if (sectionId === null || title === null) return finish(courseId, "section-failed");

  const { data, error } = await supabase
    .from("sections")
    .update({ title })
    .eq("id", sectionId)
    .eq("course_id", courseId)
    .eq("kind", "subject")
    .select("id");
  return finish(courseId, error || (data ?? []).length !== 1 ? "section-failed" : "section-renamed");
}

export async function removeSectionAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const { courseId, supabase } = await start(formData);
  if (courseId === null) return { error: "invalid-request" };
  const sectionId = parsePositiveId(formData.get("sectionId"));
  if (sectionId === null) return finish(courseId, "change-failed");

  // Counting rows: RLS filtering a delete to nothing is not an error.
  const { data, error } = await supabase
    .from("sections")
    .delete()
    .eq("id", sectionId)
    .eq("course_id", courseId)
    .select("id");
  return finish(courseId, error || (data ?? []).length !== 1 ? "change-failed" : "section-removed");
}

export async function moveSectionAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const { courseId, supabase } = await start(formData);
  if (courseId === null) return { error: "invalid-request" };
  const sectionId = parsePositiveId(formData.get("sectionId"));
  const direction = parseDirection(formData.get("direction"));
  if (sectionId === null || direction === null) return finish(courseId, "change-failed");

  const { data, error } = await supabase
    .from("sections")
    .select("id, sort_order")
    .eq("course_id", courseId)
    .limit(200);
  if (error) return finish(courseId, "change-failed");

  const ok = await applyMove("sections", data ?? [], sectionId, direction);
  return finish(courseId, ok ? "moved" : "change-failed");
}

export async function addItemAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const { admin, courseId } = await start(formData);
  if (courseId === null) return { error: "invalid-request" };
  const sectionId = parsePositiveId(formData.get("sectionId"));
  const type = parseItemType(formData.get("type"));
  if (sectionId === null || type === null) return finish(courseId, "item-failed");

  // Friendly refusal before the database trigger has to: the full-mocks
  // section holds tests only.
  if (type !== "test") {
    const { data: target } = await (await createServerSupabaseClient())
      .from("sections")
      .select("kind")
      .eq("id", sectionId)
      .eq("course_id", courseId)
      .maybeSingle();
    if (target && !canHoldItem(target, type)) return finish(courseId, "mocks-tests-only");
  }

  let ok: boolean;
  if (type === "text") {
    const title = normaliseTitle(formData.get("title"));
    const body = normaliseBody(formData.get("body"));
    if (title === null || body === null) return finish(courseId, "item-failed");
    ok = await appendCurriculumItem(admin, { courseId, sectionId }, { body, title, type });
  } else {
    const refId = parsePositiveId(formData.get("refId"));
    if (refId === null) return finish(courseId, "item-failed");
    const { data: same } = await (await createServerSupabaseClient())
      .from("curriculum_items")
      .select("id")
      .eq("section_id", sectionId)
      .eq("type", type)
      .eq("ref_id", refId)
      .limit(1);
    if (same?.length) return finish(courseId, "item-duplicate");
    ok = await appendCurriculumItem(admin, { courseId, sectionId }, { refId, type });
  }
  return finish(courseId, ok ? "item-added" : "item-failed");
}

// D8: from the attach-module panel's empty library, create a module and attach
// it to the subject in one step. If the attach is refused, the new module is
// removed so nothing half-done is left behind.
export async function createAndAttachModuleAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const { admin, courseId, supabase } = await start(formData);
  if (courseId === null) return { error: "invalid-request" };
  const sectionId = parsePositiveId(formData.get("sectionId"));
  if (sectionId === null) return finish(courseId, "module-attach-failed");
  const title = normaliseTitle(formData.get("title"));
  if (title === null) return { error: "title-invalid" };

  const { data: section } = await supabase
    .from("sections")
    .select("id, kind")
    .eq("id", sectionId)
    .eq("course_id", courseId)
    .maybeSingle();
  if (!section) return finish(courseId, "module-attach-failed");
  if (section.kind === "mocks") return finish(courseId, "mocks-no-modules");

  const { data: created, error } = await supabase
    .from("modules")
    .insert({ org_id: admin.orgId, title })
    .select("id")
    .single();
  if (error || !created) return { error: "create-failed" };

  const rollback = async () => {
    await supabase.from("modules").delete().eq("id", created.id);
  };
  const { data: existing, error: readError } = await supabase
    .from("section_modules")
    .select("module_id, sort_order")
    .eq("section_id", sectionId)
    .limit(2000);
  if (readError) {
    await rollback();
    return { error: "create-failed" };
  }

  const { error: attachError } = await supabase.from("section_modules").insert({
    module_id: created.id,
    org_id: admin.orgId,
    section_id: sectionId,
    sort_order: nextSortOrder(
      (existing ?? []).map((row) => ({ id: row.module_id as number, sortOrder: row.sort_order as number })),
    ),
  });
  if (attachError) {
    await rollback();
    return { error: "create-failed" };
  }
  revalidatePath("/admin/modules");
  return finish(courseId, "module-attached");
}

export async function removeItemAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const { courseId, supabase } = await start(formData);
  if (courseId === null) return { error: "invalid-request" };
  const itemId = parsePositiveId(formData.get("itemId"));
  if (itemId === null) return finish(courseId, "change-failed");

  const { data, error } = await supabase
    .from("curriculum_items")
    .delete()
    .eq("id", itemId)
    .select("id");
  return finish(courseId, error || (data ?? []).length !== 1 ? "change-failed" : "item-removed");
}
