import "server-only";

import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import {
  buildVideoUsage,
  type UsageAttachmentRow,
  type UsageCourseRow,
  type UsageItemRow,
  type UsageModuleRow,
  type UsageSectionRow,
  type VideoUsage,
} from "../video-usage";

// One set of queries for a whole page of videos, never one set per row.
const rowLimit = 5000;

// Where each video on the page is used: a curriculum item in a section, or in a
// module attached to sections through `section_modules`. RLS scopes every table
// to the admin's own organisation.
export async function listVideoUsage(videoIds: number[]): Promise<Map<number, VideoUsage>> {
  const ids = [...new Set(videoIds)];
  if (ids.length === 0) return new Map();

  const supabase = await createServerSupabaseClient();
  const itemsResult = await supabase
    .from("curriculum_items")
    .select("ref_id, section_id, module_id")
    .eq("type", "video")
    .in("ref_id", ids)
    .limit(rowLimit);
  if (itemsResult.error) {
    throw new Error(`Unable to load where videos are used: ${itemsResult.error.message}`);
  }
  const items = (itemsResult.data ?? []) as UsageItemRow[];

  const moduleIds = [
    ...new Set(items.flatMap((item) => (item.module_id === null ? [] : [item.module_id]))),
  ];
  const attachments: UsageAttachmentRow[] = [];
  if (moduleIds.length > 0) {
    const attachedResult = await supabase
      .from("section_modules")
      .select("module_id, section_id")
      .in("module_id", moduleIds)
      .limit(rowLimit);
    if (attachedResult.error) {
      throw new Error(`Unable to load where videos are used: ${attachedResult.error.message}`);
    }
    attachments.push(...((attachedResult.data ?? []) as UsageAttachmentRow[]));
  }

  const sectionIds = [
    ...new Set([
      ...items.flatMap((item) => (item.section_id === null ? [] : [item.section_id])),
      ...attachments.map((attachment) => attachment.section_id),
    ]),
  ];
  let sections: UsageSectionRow[] = [];
  if (sectionIds.length > 0) {
    const sectionsResult = await supabase
      .from("sections")
      .select("id, course_id")
      .in("id", sectionIds)
      .limit(rowLimit);
    if (sectionsResult.error) {
      throw new Error(`Unable to load where videos are used: ${sectionsResult.error.message}`);
    }
    sections = (sectionsResult.data ?? []) as UsageSectionRow[];
  }

  const courseIds = [...new Set(sections.map((section) => section.course_id))];
  let courses: UsageCourseRow[] = [];
  if (courseIds.length > 0) {
    const coursesResult = await supabase
      .from("courses")
      .select("id, kind, title")
      .in("id", courseIds)
      .limit(rowLimit);
    if (coursesResult.error) {
      throw new Error(`Unable to load where videos are used: ${coursesResult.error.message}`);
    }
    courses = (coursesResult.data ?? []) as UsageCourseRow[];
  }

  let modules: UsageModuleRow[] = [];
  if (moduleIds.length > 0) {
    const modulesResult = await supabase
      .from("modules")
      .select("id, title")
      .in("id", moduleIds)
      .limit(rowLimit);
    if (modulesResult.error) {
      throw new Error(`Unable to load where videos are used: ${modulesResult.error.message}`);
    }
    modules = (modulesResult.data ?? []) as UsageModuleRow[];
  }

  return buildVideoUsage({ attachments, courses, items, modules, sections, videoIds: ids });
}
