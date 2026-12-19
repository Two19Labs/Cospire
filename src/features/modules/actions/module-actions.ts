"use server";

import { revalidatePath } from "next/cache";

import type { ActionState } from "@/shared/ui/action-state";
import { redirect } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import {
  nextSortOrder,
  normaliseBody,
  parseItemType,
} from "@/features/curriculum/curriculum";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import {
  buildModuleHref,
  copyTitle,
  moduleMessages,
  normaliseTitle,
  parsePositiveId,
  type ModuleMessage,
} from "../modules";

// The module library's writes. Thin: RLS (`modules_*_admin`,
// `curriculum_items_*_admin`) decides who may write and the database triggers
// refuse an item naming another organisation's document or mock. Destinations
// are built from parsed values, never from a form field.

function finish(moduleId: number, message: ModuleMessage): ActionState {
  revalidatePath(`/admin/modules/${moduleId}`);
  return moduleMessages[message].error ? { error: message } : { notice: message };
}

async function start(formData: FormData) {
  const admin = await requireRole("admin");
  const moduleId = parsePositiveId(formData.get("moduleId"));
  return { admin, moduleId, supabase: await createServerSupabaseClient() };
}

export async function createModuleAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const admin = await requireRole("admin");
  const title = normaliseTitle(formData.get("title"));
  if (title === null) return { error: "title-invalid" };

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.from("modules").insert({ org_id: admin.orgId, title }).select("id").single();
  if (error || !data) return { error: "create-failed" };

  revalidatePath("/admin/modules");
  redirect(buildModuleHref(data.id, "created"));
}

export async function renameModuleAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const { moduleId, supabase } = await start(formData);
  if (moduleId === null) return { error: "invalid-request" };
  const title = normaliseTitle(formData.get("title"));
  if (title === null) return finish(moduleId, "title-invalid");

  const { data, error } = await supabase.from("modules").update({ title }).eq("id", moduleId).select("id");
  revalidatePath("/admin/modules");
  return finish(moduleId, error || (data ?? []).length !== 1 ? "rename-failed" : "renamed");
}

// A variation starts as a copy: the title plus " (copy)" and every item in
// order. Attachments are deliberately not copied.
export async function duplicateModuleAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const { admin, moduleId, supabase } = await start(formData);
  if (moduleId === null) return { error: "invalid-request" };

  const [source, items] = await Promise.all([
    supabase.from("modules").select("title").eq("id", moduleId).maybeSingle(),
    supabase
      .from("curriculum_items")
      .select("type, ref_id, title, body, sort_order")
      .eq("module_id", moduleId)
      .order("sort_order")
      .order("id")
      .limit(2000),
  ]);
  if (source.error || !source.data || items.error) return finish(moduleId, "duplicate-failed");

  const { data: created, error } = await supabase
    .from("modules")
    .insert({ org_id: admin.orgId, title: copyTitle(source.data.title) })
    .select("id")
    .single();
  if (error || !created) return finish(moduleId, "duplicate-failed");

  const rows = (items.data ?? []).map((item, position) => ({
    body: item.body,
    module_id: created.id,
    org_id: admin.orgId,
    ref_id: item.ref_id,
    sort_order: position,
    title: item.title,
    type: item.type,
  }));
  if (rows.length > 0) {
    const { error: copyError } = await supabase.from("curriculum_items").insert(rows);
    if (copyError) {
      // Never leave a half-copied module behind.
      await supabase.from("modules").delete().eq("id", created.id);
      return finish(moduleId, "duplicate-failed");
    }
  }

  revalidatePath("/admin/modules");
  redirect(buildModuleHref(created.id, "duplicated"));
}

export async function addModuleItemAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const { admin, moduleId, supabase } = await start(formData);
  if (moduleId === null) return { error: "invalid-request" };
  const type = parseItemType(formData.get("type"));
  if (type === null) return finish(moduleId, "item-failed");

  const fields =
    type === "text"
      ? { body: normaliseBody(formData.get("body")), title: normaliseTitle(formData.get("title")) }
      : { ref_id: parsePositiveId(formData.get("refId")) };
  if (Object.values(fields).some((value) => value === null)) return finish(moduleId, "item-failed");

  const { data: existing, error: readError } = await supabase
    .from("curriculum_items")
    .select("id, sort_order")
    .eq("module_id", moduleId)
    .limit(2000);
  if (readError) return finish(moduleId, "item-failed");

  const { error } = await supabase.from("curriculum_items").insert({
    ...fields,
    module_id: moduleId,
    org_id: admin.orgId,
    sort_order: nextSortOrder((existing ?? []).map((row) => ({ id: row.id, sortOrder: row.sort_order }))),
    type,
  });
  return finish(moduleId, error ? "item-failed" : "item-added");
}

export async function removeModuleItemAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const { moduleId, supabase } = await start(formData);
  if (moduleId === null) return { error: "invalid-request" };
  const itemId = parsePositiveId(formData.get("itemId"));
  if (itemId === null) return finish(moduleId, "change-failed");

  const { data, error } = await supabase
    .from("curriculum_items")
    .delete()
    .eq("id", itemId)
    .eq("module_id", moduleId)
    .select("id");
  return finish(moduleId, error || (data ?? []).length !== 1 ? "change-failed" : "item-removed");
}

// Text readings are edited in place; library-backed items stay read-only here
// because their title and content live in their own features.
export async function updateReadingAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const { moduleId, supabase } = await start(formData);
  if (moduleId === null) return { error: "invalid-request" };
  const itemId = parsePositiveId(formData.get("itemId"));
  if (itemId === null) return finish(moduleId, "change-failed");
  const title = normaliseTitle(formData.get("title"));
  const body = normaliseBody(formData.get("body"));
  if (title === null || body === null) return finish(moduleId, "reading-invalid");

  const { data, error } = await supabase
    .from("curriculum_items")
    .update({ body, title })
    .eq("id", itemId)
    .eq("module_id", moduleId)
    .eq("type", "text")
    .select("id");
  return finish(moduleId, error || (data ?? []).length !== 1 ? "change-failed" : "reading-saved");
}
