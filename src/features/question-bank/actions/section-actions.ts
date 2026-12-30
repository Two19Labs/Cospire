"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { buildSectionsHref, normaliseSectionName, parseId } from "../list-params";
import { topicMaxLength } from "../question-input";

// The one admin screen the owner chose on 2026-09-21, so the analytics group on
// a fixed list rather than on whatever spelling an author typed.

function parseSortOrder(raw: FormDataEntryValue | null): number | null {
  if (raw === null || raw === "") return 0;
  if (typeof raw !== "string" || !/^-?\d{1,6}$/.test(raw.trim())) return null;
  return Number(raw.trim());
}

function fail(code?: string, sectionId?: number): never {
  if (code === "23505") redirect(buildSectionsHref({ error: "duplicate" }));
  if (code === "23503") redirect(buildSectionsHref(sectionId === undefined ? { error: "in-use" } : { error: "in-use", sectionId }));
  redirect(buildSectionsHref({ error: "failed" }));
}

export async function createSectionAction(formData: FormData): Promise<void> {
  const admin = await requireRole("admin");
  const name = normaliseSectionName(formData.get("name"));
  const sortOrder = parseSortOrder(formData.get("sortOrder"));
  if (!name || sortOrder === null) redirect(buildSectionsHref({ error: "invalid" }));

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("question_sections")
    .insert({ name, org_id: admin.orgId, sort_order: sortOrder })
    .select("id");

  if (error || !data || data.length !== 1) fail(error?.code);

  revalidatePath("/admin/questions");
  redirect(buildSectionsHref({ notice: "created" }));
}

export async function updateSectionAction(formData: FormData): Promise<void> {
  await requireRole("admin");
  const sectionId = parseId(formData.get("sectionId"));
  const name = normaliseSectionName(formData.get("name"));
  const sortOrder = parseSortOrder(formData.get("sortOrder"));
  if (sectionId === null || !name || sortOrder === null) redirect(buildSectionsHref({ error: "invalid" }));

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("question_sections")
    .update({ name, sort_order: sortOrder })
    .eq("id", sectionId)
    .select("id");

  if (error || !data || data.length !== 1) fail(error?.code);

  revalidatePath("/admin/questions");
  redirect(buildSectionsHref({ notice: "updated" }));
}

export async function deleteSectionAction(formData: FormData): Promise<void> {
  await requireRole("admin");
  const sectionId = parseId(formData.get("sectionId"));
  if (sectionId === null) redirect(buildSectionsHref({ error: "invalid" }));

  const supabase = await createServerSupabaseClient();
  // `questions.section_id` is ON DELETE RESTRICT, so a section still holding a
  // question -- archived ones included -- is refused with 23503.
  const { data, error } = await supabase.from("question_sections").delete().eq("id", sectionId).select("id");

  if (error || !data || data.length !== 1) fail(error?.code, sectionId);

  revalidatePath("/admin/questions");
  redirect(buildSectionsHref({ notice: "deleted" }));
}

// The database decides who may merge; these only put its refusal into words.
function refused(code: string | undefined, open?: number): never {
  const error = code === "42501" ? "not-admin" : code === "P0002" ? "gone" : "failed";
  redirect(buildSectionsHref({ error, open }));
}

// Several topics of one section become one; with one topic it is a rename.
export async function mergeTopicsAction(formData: FormData): Promise<void> {
  await requireRole("admin");
  const sectionId = parseId(formData.get("sectionId"));
  // Sent back exactly as stored: tidying them here would miss the rows.
  const from = formData.getAll("from").filter((value): value is string => typeof value === "string");
  const raw = formData.get("into");
  const into = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (sectionId === null || from.length === 0 || !into || into.length > topicMaxLength) {
    redirect(buildSectionsHref({ error: "topic", open: sectionId ?? undefined }));
  }

  const supabase = await createServerSupabaseClient();
  // A merge needs the confirmation. The rename box posts without it, so a name
  // another topic already has is refused here when scripting is off.
  if (formData.get("confirmed") !== "yes") {
    const { count, error: readError } = await supabase
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("section_id", sectionId)
      .eq("topic", into);
    if (readError) refused(readError.code, sectionId);
    if (from.length > 1 || (count ?? 0) > 0) redirect(buildSectionsHref({ error: "topic-exists", open: sectionId }));
  }
  const { error } = await supabase.rpc("merge_question_topics", { p_from: from, p_into: into, p_section: sectionId });
  if (error) refused(error.code, sectionId);

  revalidatePath("/admin/questions");
  redirect(buildSectionsHref({ notice: "topics", open: sectionId }));
}

export async function mergeSectionsAction(formData: FormData): Promise<void> {
  await requireRole("admin");
  const from = parseId(formData.get("from"));
  const into = parseId(formData.get("into"));
  if (from === null || into === null || from === into) redirect(buildSectionsHref({ error: "target" }));

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.rpc("merge_question_sections", { p_from: from, p_into: into });
  if (error) refused(error.code, from);

  revalidatePath("/admin/questions");
  redirect(buildSectionsHref({ notice: "merged", open: into }));
}
