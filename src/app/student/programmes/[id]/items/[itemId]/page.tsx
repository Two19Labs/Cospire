import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { parsePositiveId } from "@/features/curriculum/curriculum";
import { getStudentProgramme } from "@/features/curriculum/queries/student-programmes";

export const metadata: Metadata = { title: "Programme item" };

// The old item page redirects into the subject study screen with this item
// selected. Tests open through the mock screen, so any programme item resolves
// to the subject that holds it (directly or through an attached module).
export default async function StudentProgrammeItemPage({
  params,
}: {
  params: Promise<{ id: string; itemId: string }>;
}) {
  const profile = await requireRole("student");
  const { id, itemId: rawItemId } = await params;
  const courseId = parsePositiveId(id);
  const itemId = parsePositiveId(rawItemId);
  if (courseId === null || itemId === null) notFound();

  const view = await getStudentProgramme(courseId, profile.id);
  if (!view) notFound();

  const direct = view.sections.find(
    (section) => section.kind !== "mocks" && section.items.some((item) => item.id === itemId),
  );
  if (direct) {
    redirect(`/student/programmes/${courseId}/subjects/${direct.id}?item=${itemId}`);
  }
  for (const [sectionId, modules] of view.modules) {
    if (modules.some((module) => module.items.some((item) => item.id === itemId))) {
      redirect(`/student/programmes/${courseId}/subjects/${sectionId}?item=${itemId}`);
    }
  }
  notFound();
}
