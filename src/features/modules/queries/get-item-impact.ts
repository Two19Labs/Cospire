import "server-only";

import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { itemImpactCourses, type ItemImpactCourse } from "../modules";

// Who loses progress if this module item is removed: every course the module
// is attached to, with the number of students holding progress for this item in
// that course. Only loaded when the remove modal is open. RLS scopes both reads
// to the admin's organisation.
export async function getModuleItemImpact(moduleId: number, itemId: number): Promise<ItemImpactCourse[]> {
  const supabase = await createServerSupabaseClient();
  const [item, attachments] = await Promise.all([
    supabase.from("curriculum_items").select("id").eq("id", itemId).eq("module_id", moduleId).maybeSingle(),
    supabase
      .from("section_modules")
      .select("module_id, sections(course_id, courses(title))")
      .eq("module_id", moduleId)
      .limit(2000),
  ]);
  if (item.error) throw new Error(`Unable to check the item: ${item.error.message}`);
  if (!item.data) return [];
  if (attachments.error) throw new Error(`Unable to load where the module is used: ${attachments.error.message}`);

  const rows = (attachments.data ?? []).flatMap((row) => {
    const section = row.sections as unknown as { course_id: number; courses: { title: string } | null } | null;
    return section
      ? [{ courseId: section.course_id, courseTitle: section.courses?.title ?? "", moduleId: row.module_id }]
      : [];
  });
  if (rows.length === 0) return [];

  const { data: progress, error } = await supabase
    .from("item_progress")
    .select("course_id, student_id")
    .eq("item_id", itemId)
    .limit(5000);
  if (error) throw new Error(`Unable to count progress on this item: ${error.message}`);

  return itemImpactCourses(
    rows,
    (progress ?? []).map((row) => ({ courseId: row.course_id, studentId: row.student_id })),
  );
}
