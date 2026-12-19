import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { parsePositiveId } from "@/features/curriculum/curriculum";
import { getStudentProgramme } from "@/features/curriculum/queries/student-programmes";

export const metadata: Metadata = { title: "Module" };

// The old module page redirects into the subject study screen with the
// module's first item selected.
export default async function StudentModulePage({
  params,
}: {
  params: Promise<{ id: string; moduleId: string }>;
}) {
  const profile = await requireRole("student");
  const { id, moduleId: rawModuleId } = await params;
  const courseId = parsePositiveId(id);
  const moduleId = parsePositiveId(rawModuleId);
  if (courseId === null || moduleId === null) notFound();

  const view = await getStudentProgramme(courseId, profile.id);
  if (!view) notFound();

  const entry = [...view.modules.entries()].find(([, modules]) =>
    modules.some((module) => module.id === moduleId),
  );
  if (!entry) notFound();
  const [subjectId, modules] = entry;
  const firstItemId = modules.find((module) => module.id === moduleId)?.items[0]?.id;

  redirect(
    `/student/programmes/${courseId}/subjects/${subjectId}${firstItemId === undefined ? "" : `?item=${firstItemId}`}`,
  );
}
