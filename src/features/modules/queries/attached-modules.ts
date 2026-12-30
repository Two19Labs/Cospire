import "server-only";

import { loadItemTitles } from "@/features/curriculum/queries/get-curriculum";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { groupAttachments, type AttachedModule, type AttachmentRow } from "../attachments";

// The modules attached to each of a programme's subjects, in order, with each
// module's items. Keyed by section id. RLS scopes it to the admin's org.
export async function listAttachedModules(courseId: number): Promise<Map<number, AttachedModule[]>> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("section_modules")
    .select("section_id, module_id, sort_order, modules(title, curriculum_items(id, type, ref_id, title, body, sort_order)), sections!inner(course_id)")
    .eq("sections.course_id", courseId)
    .limit(2000);
  if (error) throw new Error(`Unable to load the attached modules: ${error.message}`);
  const rows = (data ?? []) as unknown as AttachmentRow[];
  const titles = await loadItemTitles(supabase, rows.flatMap((row) => row.modules?.curriculum_items ?? []));
  const grouped = groupAttachments(rows, titles);

  // "Used in N courses": every attachment of these modules, in any course
  // (the same read the Modules list makes), counted by distinct course.
  const moduleIds = [...new Set([...grouped.values()].flat().map((module) => module.moduleId))];
  if (moduleIds.length === 0) return grouped;
  const usage = await supabase.from("section_modules").select("module_id, sections(course_id)").in("module_id", moduleIds).limit(5000);
  if (usage.error) throw new Error(`Unable to count where modules are used: ${usage.error.message}`);
  const courses = new Map<number, Set<number>>();
  for (const row of usage.data ?? []) {
    const section = row.sections as unknown as { course_id: number } | null;
    if (section) courses.set(row.module_id, (courses.get(row.module_id) ?? new Set()).add(section.course_id));
  }
  for (const attachment of [...grouped.values()].flat()) attachment.courseCount = Math.max(1, courses.get(attachment.moduleId)?.size ?? 0);
  return grouped;
}
