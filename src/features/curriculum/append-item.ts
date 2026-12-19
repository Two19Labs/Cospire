import "server-only";

import type { Profile } from "@/features/auth/types";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { nextSortOrder, type CoursePlacement, type Placement } from "./curriculum";

export { parsePlacement, type Placement } from "./curriculum";

// Putting an item at the end of a programme section or a module, shared by the
// builders' Add and by uploads started from them. Not a "use server" file on
// purpose: every export of one is a public endpoint.
//
// Everything goes through the admin's own session, so RLS (`*_insert_admin`)
// and `private.validate_curriculum_item` still decide what may be inserted.

// The section must belong to this programme. Read through RLS, so a section in
// another organisation is simply not found. Sections exist only on programmes
// (a trigger refuses one on an ARS process), so this also proves the course is one.
export async function sectionInCourse(placement: CoursePlacement): Promise<boolean> {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from("sections")
    .select("id")
    .eq("id", placement.sectionId)
    .eq("course_id", placement.courseId)
    .maybeSingle();
  return Boolean(data);
}

// A module target must belong to the admin's organisation, checked explicitly
// rather than trusting a form field.
export async function moduleInOrg(moduleId: number, orgId: number): Promise<boolean> {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from("modules")
    .select("id")
    .eq("id", moduleId)
    .eq("org_id", orgId)
    .maybeSingle();
  return Boolean(data);
}

export async function placementInOrg(placement: Placement, orgId: number): Promise<boolean> {
  return "moduleId" in placement
    ? moduleInOrg(placement.moduleId, orgId)
    : sectionInCourse(placement);
}

export async function appendCurriculumItem(
  admin: Profile,
  placement: Placement,
  fields: { type: "document" | "test" | "video"; refId: number } | { type: "text"; title: string; body: string },
): Promise<boolean> {
  if ("moduleId" in placement) {
    if (!(await moduleInOrg(placement.moduleId, admin.orgId))) return false;
  } else if (!(await sectionInCourse(placement))) {
    return false;
  }
  const supabase = await createServerSupabaseClient();
  const column = "moduleId" in placement ? "module_id" : "section_id";
  const targetId = "moduleId" in placement ? placement.moduleId : placement.sectionId;
  const { data: existing, error: readError } = await supabase
    .from("curriculum_items")
    .select("id, sort_order")
    .eq(column, targetId)
    .limit(2000);
  if (readError) return false;

  const target = "moduleId" in placement ? { module_id: placement.moduleId } : { section_id: placement.sectionId };
  const { error } = await supabase.from("curriculum_items").insert({
    ...(fields.type === "text" ? { body: fields.body, title: fields.title } : { ref_id: fields.refId }),
    ...target,
    org_id: admin.orgId,
    sort_order: nextSortOrder(
      (existing ?? []).map((row) => ({ id: row.id as number, sortOrder: row.sort_order as number })),
    ),
    type: fields.type,
  });
  return !error;
}
