import "server-only";

import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import {
  completionPercent,
  isItemComplete,
  progressByCourse,
  splitSections,
  summariseProgress,
  uniqueItems,
  type CurriculumItemType,
  type ProgressInput,
} from "../curriculum";
import { getCurriculum, loadItemTitles, type CurriculumSection } from "./get-curriculum";
import { subjectSequence } from "../student/subject-sequence";

export interface StudentProgramme {
  id: number;
  title: string;
}

// A programme in a list, with how far through it this student is.
export interface StudentProgrammeRow extends StudentProgramme {
  complete: number;
  logoPath: string | null;
  percent: number;
  total: number;
}

export const studentProgrammesPageSize = 25;

interface EmbeddedItem {
  id: number;
  ref_id: number | null;
  type: CurriculumItemType;
}

// This student's progress rows, read once for a whole page of programmes and
// split by the programme each was made in. Their own rows only, so small and
// bounded.
async function readProgress(studentId: string): Promise<(courseId: number) => ProgressInput> {
  const supabase = await createServerSupabaseClient();
  const stored = await supabase
    .from("item_progress")
    .select("item_id, course_id, completed")
    .eq("student_id", studentId)
    .limit(5000);
  if (stored.error) throw new Error(`Unable to load progress: ${stored.error.message}`);
  return progressByCourse(stored.data ?? []);
}

// The programmes this student holds, with progress, in one round trip of
// three parallel reads: the courses with their items embedded, and the
// student's progress. `courses_select_authorized` returns only granted
// courses; `kind` is filtered because an ARS process is a course too.
export async function listStudentProgrammes(
  page: number,
  studentId: string,
  pageSize = studentProgrammesPageSize,
): Promise<{
  page: number;
  pageCount: number;
  rows: StudentProgrammeRow[];
}> {
  const supabase = await createServerSupabaseClient();
  const from = (page - 1) * pageSize;
  const [result, progress] = await Promise.all([
    supabase
      .from("courses")
      .select("id, title, logo_path, sections(curriculum_items(id, type, ref_id), section_modules(modules(curriculum_items(id, type, ref_id))))", { count: "exact" })
      .eq("kind", "programme")
      .order("sort_order")
      .order("id")
      .range(from, from + pageSize - 1),
    readProgress(studentId),
  ]);
  const { count, data, error } = result;
  if (error) throw new Error(`Unable to list programmes: ${error.message}`);
  return {
    page: Math.min(page, Math.max(1, Math.ceil((count ?? 0) / pageSize))),
    pageCount: Math.max(1, Math.ceil((count ?? 0) / pageSize)),
    rows: (data ?? []).map((row) => {
      const sections = (row.sections ?? []) as unknown as {
        curriculum_items: EmbeddedItem[] | null;
        section_modules: { modules: { curriculum_items: EmbeddedItem[] | null } | null }[] | null;
      }[];
      // Subject items plus every attached module's items, each counted once.
      const items = sections
        .flatMap((section) => [
          ...(section.curriculum_items ?? []),
          ...(section.section_modules ?? []).flatMap((link) => link.modules?.curriculum_items ?? []),
        ])
        .map((item) => ({ id: item.id, refId: item.ref_id, type: item.type }));
      const { complete, percent, total } = summariseProgress(items, progress(row.id as number));
      return { complete, id: row.id as number, logoPath: row.logo_path as string | null, percent, title: row.title as string, total };
    }),
  };
}

// An item inside a module. The title is null for a document, test or video
// (read from its library row on the module page) and set for a reading.
export interface ModuleItem {
  body: string | null;
  id: number;
  refId: number | null;
  sortOrder: number;
  title: string | null;
  type: CurriculumItemType;
}

export interface StudentModule {
  complete: number;
  id: number;
  items: ModuleItem[];
  percent: number;
  title: string;
  total: number;
}

export interface ProgrammeView {
  complete: Set<number>;
  // Attached modules per subject (section id), in order, with this programme's progress.
  modules: Map<number, StudentModule[]>;
  percent: number;
  programme: StudentProgramme;
  sections: CurriculumSection[];
  total: number;
}

interface ModuleRow {
  curriculum_items: { body: string | null; id: number; ref_id: number | null; sort_order: number; title: string | null; type: CurriculumItemType }[] | null;
  id: number;
  title: string;
}

function toModuleItems(rows: ModuleRow["curriculum_items"]): ModuleItem[] {
  return (rows ?? [])
    .map((row) => ({ body: row.body, id: row.id, refId: row.ref_id, sortOrder: row.sort_order, title: row.title, type: row.type }))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
}

const moduleSelect = "modules(id, title, curriculum_items(id, type, ref_id, title, body, sort_order))";

// One programme for the signed-in student, with progress. Null when the
// student does not hold it (RLS hides the course row).
export async function getStudentProgramme(
  courseId: number,
  studentId: string,
): Promise<ProgrammeView | null> {
  const supabase = await createServerSupabaseClient();
  // Everything at once rather than in turn. RLS hides a programme the student
  // does not hold from every one of these reads, and the course row still
  // decides whether the page exists. The progress read is this student's own
  // rows across the platform -- small, and bounded.
  const [courseResult, sections, progressFor, links] = await Promise.all([
    supabase.from("courses").select("id, title").eq("id", courseId).eq("kind", "programme").maybeSingle(),
    getCurriculum(courseId),
    readProgress(studentId),
    supabase
      .from("section_modules")
      .select(`section_id, module_id, sort_order, ${moduleSelect}, sections!inner(course_id)`)
      .eq("sections.course_id", courseId)
      .order("sort_order")
      .order("module_id")
      .limit(2000),
  ]);
  if (courseResult.error) throw new Error(`Unable to load the programme: ${courseResult.error.message}`);
  if (links.error) throw new Error(`Unable to load the modules: ${links.error.message}`);
  const course = courseResult.data;
  if (!course) return null;

  // Only rows made in this programme count: a shared module's item done in
  // another programme is not done here. Every item type, tests included, is
  // complete from its stored item_progress row.
  const progress = progressFor(courseId);
  const modules = new Map<number, StudentModule[]>();
  for (const link of (links.data ?? []) as unknown as { module_id: number; modules: ModuleRow | null; section_id: number }[]) {
    if (!link.modules) continue;
    const items = toModuleItems(link.modules.curriculum_items);
    const list = modules.get(link.section_id) ?? [];
    list.push({ ...summariseProgress(items, progress), id: link.modules.id, items, title: link.modules.title });
    modules.set(link.section_id, list);
  }

  const items = uniqueItems([
    ...sections.flatMap((section) => section.items),
    ...[...modules.values()].flat().flatMap((module) => module.items),
  ]);
  const complete = new Set(items.filter((item) => isItemComplete(item, progress)).map((item) => item.id));

  return {
    complete,
    modules,
    percent: completionPercent(complete.size, items.length),
    programme: { id: course.id as number, title: course.title as string },
    sections,
    total: items.length,
  };
}

export interface NextCourseItem {
  href: string;
  id: number;
  title: string;
  type: CurriculumItemType;
}

// The first unfinished item of a programme for this student, in study order:
// each subject's modules in order, then its subject-level items, then the full
// mocks. Null when the student does not hold the programme or every item is
// done. The link opens that exact item: a subject item on the subject study
// screen, and a full-mocks test at its mock page.
export async function getNextCourseItem(courseId: number, studentId: string): Promise<NextCourseItem | null> {
  const view = await getStudentProgramme(courseId, studentId);
  if (!view) return null;
  const { mocks, subjects } = splitSections(view.sections);

  const candidates: {
    id: number;
    refId: number | null;
    subjectId: number | null;
    title: string | null;
    type: CurriculumItemType;
  }[] = [];
  for (const section of subjects) {
    for (const attached of view.modules.get(section.id) ?? []) {
      for (const item of attached.items) {
        candidates.push({ id: item.id, refId: item.refId, subjectId: section.id, title: item.title, type: item.type });
      }
    }
    for (const item of section.items) {
      candidates.push({ id: item.id, refId: item.refId, subjectId: section.id, title: item.title, type: item.type });
    }
  }
  for (const item of mocks?.items ?? []) {
    candidates.push({ id: item.id, refId: item.refId, subjectId: null, title: item.title, type: item.type });
  }

  const first = candidates.find((item) => !view.complete.has(item.id));
  if (!first) return null;

  let title = first.title;
  if (!title) {
    const supabase = await createServerSupabaseClient();
    const titles = await loadItemTitles(supabase, [{ ref_id: first.refId, type: first.type }]);
    title = titles.get(`${first.type}:${first.refId}`) ?? "Unavailable";
  }
  const href =
    first.subjectId !== null
      ? `/student/programmes/${courseId}/subjects/${first.subjectId}?item=${first.id}`
      : first.type === "test" && first.refId !== null
        ? `/student/mocks/${first.refId}?course=${courseId}`
        : `/student/programmes/${courseId}`;
  return { href, id: first.id, title, type: first.type };
}

// A titled item of a subject (a module's item or a subject-level item).
export interface SubjectItem {
  body: string | null;
  id: number;
  refId: number | null;
  title: string;
  type: CurriculumItemType;
}

export interface SubjectModule {
  id: number;
  items: SubjectItem[];
  title: string;
}

export interface StudentSubject {
  complete: Set<number>;
  course: StudentProgramme;
  // Subject-level items (not inside an attached module).
  directItems: SubjectItem[];
  modules: SubjectModule[];
  percent: number;
  // The whole subject in study order: module items, then subject-level items.
  sequence: SubjectItem[];
  subject: { id: number; title: string };
  total: number;
}

interface SubjectItemRow {
  body: string | null;
  id: number;
  ref_id: number | null;
  sort_order: number;
  title: string | null;
  type: CurriculumItemType;
}

interface SubjectLinkRow {
  module_id: number;
  modules: { curriculum_items: SubjectItemRow[] | null; id: number; title: string } | null;
  sort_order: number;
}

// One subject of a programme for the signed-in student: its attached modules
// and their ordered items, then subject-level items, with this programme's
// progress. Null unless RLS shows both the programme and the subject (and the
// subject is not the programme's full-mocks section).
export async function getStudentSubject(
  courseId: number,
  subjectId: number,
  studentId: string,
): Promise<StudentSubject | null> {
  const supabase = await createServerSupabaseClient();
  const [courseResult, subjectResult, links, directResult, progressFor] = await Promise.all([
    supabase.from("courses").select("id, title").eq("id", courseId).eq("kind", "programme").maybeSingle(),
    supabase.from("sections").select("id, title, kind").eq("id", subjectId).eq("course_id", courseId).maybeSingle(),
    supabase
      .from("section_modules")
      .select(`module_id, sort_order, ${moduleSelect}`)
      .eq("section_id", subjectId)
      .order("sort_order")
      .order("module_id")
      .limit(500),
    supabase
      .from("curriculum_items")
      .select("id, type, ref_id, title, body, sort_order")
      .eq("section_id", subjectId)
      .order("sort_order")
      .order("id")
      .limit(2000),
    readProgress(studentId),
  ]);
  if (courseResult.error) throw new Error(`Unable to load the programme: ${courseResult.error.message}`);
  if (subjectResult.error) throw new Error(`Unable to load the subject: ${subjectResult.error.message}`);
  if (links.error) throw new Error(`Unable to load the modules: ${links.error.message}`);
  if (directResult.error) throw new Error(`Unable to load the items: ${directResult.error.message}`);
  const course = courseResult.data;
  const subject = subjectResult.data;
  if (!course || !subject || subject.kind === "mocks") return null;

  const byOrder = (a: SubjectItemRow, b: SubjectItemRow) => a.sort_order - b.sort_order || a.id - b.id;
  const moduleRows = ((links.data ?? []) as unknown as SubjectLinkRow[])
    .filter((link) => link.modules !== null)
    .map((link) => ({
      id: link.modules!.id,
      rows: [...(link.modules!.curriculum_items ?? [])].sort(byOrder),
      title: link.modules!.title,
    }));
  const directRows = ((directResult.data ?? []) as unknown as SubjectItemRow[]).sort(byOrder);

  const titles = await loadItemTitles(
    supabase,
    [...moduleRows.flatMap((module) => module.rows), ...directRows].map((row) => ({
      ref_id: row.ref_id,
      type: row.type,
    })),
  );
  const toItem = (row: SubjectItemRow): SubjectItem => ({
    body: row.body,
    id: row.id,
    refId: row.ref_id,
    title: row.title ?? titles.get(`${row.type}:${row.ref_id}`) ?? "Unavailable",
    type: row.type,
  });
  const modules: SubjectModule[] = moduleRows.map((module) => ({
    id: module.id,
    items: module.rows.map(toItem),
    title: module.title,
  }));
  const directItems = directRows.map(toItem);
  const sequence = subjectSequence(modules, directItems);
  const progress = progressFor(courseId);
  const complete = new Set(
    sequence.filter((item) => isItemComplete(item, progress)).map((item) => item.id),
  );
  const { percent, total } = summariseProgress(sequence, progress);
  return {
    complete,
    course: { id: course.id as number, title: course.title as string },
    directItems,
    modules,
    percent,
    sequence,
    subject: { id: subject.id as number, title: subject.title as string },
    total,
  };
}
