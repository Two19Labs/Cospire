// Pure assembly of "Used in" for a page of videos, kept out of the
// `server-only` query module so a unit test can feed it sample rows.

export interface VideoUsageLink {
  id: number;
  title: string;
}

export interface VideoUsage {
  courses: UsageCourseRow[];
  modules: VideoUsageLink[];
}

export interface UsageItemRow {
  module_id: number | null;
  ref_id: number | null;
  section_id: number | null;
}

export interface UsageAttachmentRow {
  module_id: number;
  section_id: number;
}

export interface UsageSectionRow {
  course_id: number;
  id: number;
}

export interface UsageCourseRow {
  id: number;
  // ARS processes live on their own admin page.
  kind: string;
  title: string;
}

export interface UsageModuleRow {
  id: number;
  title: string;
}

// An item directly in a section reaches that section's course. An item in a
// module reaches that module, and every course the module is attached to
// through `section_modules`. Duplicates collapse to one link per course or
// module, sorted by title so the cell reads the same on every render.
export function buildVideoUsage({
  attachments,
  courses,
  items,
  modules,
  sections,
  videoIds,
}: {
  attachments: UsageAttachmentRow[];
  courses: UsageCourseRow[];
  items: UsageItemRow[];
  modules: UsageModuleRow[];
  sections: UsageSectionRow[];
  videoIds: number[];
}): Map<number, VideoUsage> {
  const result = new Map<number, VideoUsage>();
  for (const id of videoIds) result.set(id, { courses: [], modules: [] });

  const coursesById = new Map(courses.map((course) => [course.id, course]));
  const modulesById = new Map(modules.map((module) => [module.id, module]));
  const sectionCourses = new Map(sections.map((section) => [section.id, section.course_id]));
  const moduleSections = new Map<number, number[]>();
  for (const attachment of attachments) {
    moduleSections.set(attachment.module_id, [
      ...(moduleSections.get(attachment.module_id) ?? []),
      attachment.section_id,
    ]);
  }

  const courseIdsByVideo = new Map<number, Set<number>>();
  const moduleIdsByVideo = new Map<number, Set<number>>();
  const add = (map: Map<number, Set<number>>, videoId: number, id: number) => {
    const set = map.get(videoId) ?? new Set<number>();
    set.add(id);
    map.set(videoId, set);
  };

  for (const item of items) {
    if (item.ref_id === null || !result.has(item.ref_id)) continue;

    if (item.section_id !== null) {
      const courseId = sectionCourses.get(item.section_id);
      if (courseId !== undefined) add(courseIdsByVideo, item.ref_id, courseId);
    }

    if (item.module_id !== null) {
      if (modulesById.has(item.module_id)) add(moduleIdsByVideo, item.ref_id, item.module_id);
      for (const sectionId of moduleSections.get(item.module_id) ?? []) {
        const courseId = sectionCourses.get(sectionId);
        if (courseId !== undefined) add(courseIdsByVideo, item.ref_id, courseId);
      }
    }
  }

  const sortedLinks = <T extends VideoUsageLink>(ids: Set<number> | undefined, rows: Map<number, T>): T[] =>
    [...(ids ?? [])]
      .flatMap((id) => {
        const row = rows.get(id);
        return row === undefined ? [] : [row];
      })
      .sort((a, b) => a.title.localeCompare(b.title) || a.id - b.id);

  for (const [videoId, usage] of result) {
    usage.courses = sortedLinks(courseIdsByVideo.get(videoId), coursesById);
    usage.modules = sortedLinks(moduleIdsByVideo.get(videoId), modulesById);
  }
  return result;
}
