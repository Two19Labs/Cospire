"use server";

import { revalidatePath } from "next/cache";

import type { ActionState } from "@/shared/ui/action-state";

import { requireRole } from "@/features/auth/guards";
import {
  curriculumMessages,
  nextSortOrder,
  parsePositiveId,
  type CurriculumMessage,
} from "@/features/curriculum/curriculum";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { attachFailure, mocksSectionFailure, mocksSectionTitle, toOrdered } from "../attachments";

// Attaching modules to a programme's subjects, and the programme's single
// full-mocks section. Thin: RLS (`section_modules_*_admin`, `sections_*_admin`)
// decides who may write; the primary key, the partial unique index and the
// triggers refuse a duplicate, a second mocks section and a module on the
// mocks section, and `attachFailure` turns those into sentences.

function finish(courseId: number, message: CurriculumMessage): ActionState {
  revalidatePath(`/admin/courses/${courseId}`);
  return curriculumMessages[message].error ? { error: message } : { notice: message };
}

async function start(formData: FormData) {
  const admin = await requireRole("admin");
  const courseId = parsePositiveId(formData.get("courseId"));
  return { admin, courseId, supabase: await createServerSupabaseClient() };
}

// The subject must belong to the programme in the URL (read through RLS).
async function sectionKindInCourse(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  sectionId: number,
  courseId: number,
): Promise<string | null> {
  const { data } = await supabase
    .from("sections")
    .select("kind")
    .eq("id", sectionId)
    .eq("course_id", courseId)
    .maybeSingle();
  return data?.kind ?? null;
}

async function sectionInCourse(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  sectionId: number,
  courseId: number,
): Promise<boolean> {
  return (await sectionKindInCourse(supabase, sectionId, courseId)) !== null;
}

export async function attachModuleAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const { admin, courseId, supabase } = await start(formData);
  if (courseId === null) return { error: "invalid-request" };
  const sectionId = parsePositiveId(formData.get("sectionId"));
  const moduleId = parsePositiveId(formData.get("moduleId"));
  if (sectionId === null || moduleId === null) return finish(courseId, "module-attach-failed");

  // The subject must belong to this programme (read through RLS).
  const kind = await sectionKindInCourse(supabase, sectionId, courseId);
  if (kind === null) return finish(courseId, "module-attach-failed");
  if (kind === "mocks") return finish(courseId, "mocks-no-modules");

  const { data: existing, error: readError } = await supabase
    .from("section_modules")
    .select("module_id, sort_order")
    .eq("section_id", sectionId)
    .limit(2000);
  if (readError) return finish(courseId, "module-attach-failed");

  const { error } = await supabase.from("section_modules").insert({
    module_id: moduleId,
    org_id: admin.orgId,
    section_id: sectionId,
    sort_order: nextSortOrder(toOrdered(existing.map((row) => ({ moduleId: row.module_id, sortOrder: row.sort_order })))),
  });
  return finish(courseId, error ? attachFailure(error) : "module-attached");
}

export async function detachModuleAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const { courseId, supabase } = await start(formData);
  if (courseId === null) return { error: "invalid-request" };
  const sectionId = parsePositiveId(formData.get("sectionId"));
  const moduleId = parsePositiveId(formData.get("moduleId"));
  if (sectionId === null || moduleId === null) return finish(courseId, "change-failed");
  if (!(await sectionInCourse(supabase, sectionId, courseId))) return finish(courseId, "change-failed");

  // Counting rows: RLS filtering a delete to nothing is not an error.
  const { data, error } = await supabase
    .from("section_modules")
    .delete()
    .eq("section_id", sectionId)
    .eq("module_id", moduleId)
    .select("module_id");
  return finish(courseId, error || (data ?? []).length !== 1 ? "change-failed" : "module-detached");
}

export async function addMocksSectionAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const { admin, courseId, supabase } = await start(formData);
  if (courseId === null) return { error: "invalid-request" };

  const { data: existing, error: readError } = await supabase
    .from("sections")
    .select("id, sort_order")
    .eq("course_id", courseId)
    .limit(200);
  if (readError) return finish(courseId, "mocks-failed");

  const { error } = await supabase.from("sections").insert({
    course_id: courseId,
    kind: "mocks",
    org_id: admin.orgId,
    sort_order: nextSortOrder(existing.map((row) => ({ id: row.id, sortOrder: row.sort_order }))),
    title: mocksSectionTitle,
  });
  return finish(courseId, error ? mocksSectionFailure(error) : "mocks-added");
}
