import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { StudentFullMocksScreen } from "@/features/curriculum/components/student-programme";
import { parsePositiveId } from "@/features/curriculum/curriculum";
import { getStudentProgramme } from "@/features/curriculum/queries/student-programmes";

export const metadata: Metadata = { title: "Full mocks" };

// The course's Full mocks list, opened from its Full mocks card.
export default async function StudentProgrammeMocksPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireRole("student");
  const courseId = parsePositiveId((await params).id);
  if (courseId === null) notFound();

  const view = await getStudentProgramme(courseId, profile.id);
  if (!view) notFound();

  return <StudentFullMocksScreen profile={profile} view={view} />;
}
