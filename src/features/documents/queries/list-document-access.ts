import "server-only";

import { createServerSupabaseClient } from "@/shared/db/supabase/server";

export interface AccessStudent {
  email: string;
  granted: boolean;
  id: string;
  name: string;
  // Programmes that give them this document through a section or a module.
  through: string[];
}

// The contracted ceiling is a hundred registered users, per clause 3.1, so the
// student list behind the access picker is bounded by the agreement rather than
// by hope. The cap is here anyway: a picker is not a paginated listing, and a
// silently truncated one is better than a page that grows without limit.
const studentPickerLimit = 500;

// Who may read this document, and who could be given it.
//
// Both halves come back through the caller's own client. An admin sees their own
// organisation's students because `profiles_select_authorized` says so, and the
// grants because `content_access_select_authorized` does. Nothing here filters
// by organisation, and that absence is what the cross-organisation test in the
// audit actually proves.
export async function listDocumentAccess(
  documentId: number,
): Promise<AccessStudent[]> {
  const supabase = await createServerSupabaseClient();

  const [studentsResult, grantsResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, name, email")
      .eq("role", "student")
      .eq("status", "active")
      .order("name", { ascending: true })
      .order("id", { ascending: true })
      .limit(studentPickerLimit),
    supabase
      .from("content_access")
      .select("student_id")
      .eq("resource_type", "document")
      .eq("resource_id", documentId),
  ]);

  if (studentsResult.error) {
    throw new Error(
      `Unable to list students: ${studentsResult.error.message}`,
    );
  }

  if (grantsResult.error) {
    throw new Error(
      `Unable to list document access: ${grantsResult.error.message}`,
    );
  }

  const programmes = await programmesGiving(documentId);

  const granted = new Set<string>();
  for (const entry of grantsResult.data ?? []) {
    const studentId = (entry as Record<string, unknown>).student_id;
    if (typeof studentId === "string") granted.add(studentId);
  }

  return (studentsResult.data ?? []).map((entry) => {
    const row = entry as Record<string, unknown>;

    if (
      typeof row.id !== "string" ||
      typeof row.name !== "string" ||
      typeof row.email !== "string"
    ) {
      throw new Error("A profile row came back in an unexpected shape.");
    }

    return {
      email: row.email,
      granted: granted.has(row.id),
      id: row.id,
      name: row.name,
      through: programmes.get(row.id) ?? [],
    };
  });
}

// Which students reach the document through a programme, and through which. It
// walks the same path as `private.student_has_programme_item`, which
// `documents_select_authorized` relies on: an item in a section, or in a module
// attached to a section, of a programme the student holds a 'course' grant on.
// Read with the admin's own client. It only labels the list; the database still
// decides who may open the file.
async function programmesGiving(documentId: number): Promise<Map<string, string[]>> {
  const supabase = await createServerSupabaseClient();
  const result = new Map<string, string[]>();
  const check = (error: { message: string } | null) => {
    if (error) throw new Error(`Unable to list document access: ${error.message}`);
  };

  const items = await supabase
    .from("curriculum_items")
    .select("section_id, module_id")
    .eq("type", "document")
    .eq("ref_id", documentId);
  check(items.error);

  const sectionIds = (items.data ?? []).flatMap((item) => (item.section_id === null ? [] : [item.section_id]));
  const moduleIds = (items.data ?? []).flatMap((item) => (item.module_id === null ? [] : [item.module_id]));
  if (moduleIds.length > 0) {
    const attached = await supabase.from("section_modules").select("section_id").in("module_id", moduleIds);
    check(attached.error);
    sectionIds.push(...(attached.data ?? []).map((row) => row.section_id));
  }
  if (sectionIds.length === 0) return result;

  const sections = await supabase.from("sections").select("course_id").in("id", [...new Set(sectionIds)]);
  check(sections.error);
  const courseIds = [...new Set((sections.data ?? []).map((row) => row.course_id))];
  if (courseIds.length === 0) return result;

  const [courses, grants] = await Promise.all([
    supabase.from("courses").select("id, title").eq("kind", "programme").in("id", courseIds),
    supabase.from("content_access").select("student_id, resource_id").eq("resource_type", "course").in("resource_id", courseIds),
  ]);
  check(courses.error);
  check(grants.error);

  const titles = new Map((courses.data ?? []).map((course) => [course.id, course.title]));
  for (const grant of grants.data ?? []) {
    const title = titles.get(grant.resource_id);
    if (title === undefined) continue;
    result.set(grant.student_id, [...(result.get(grant.student_id) ?? []), title]);
  }
  return result;
}
