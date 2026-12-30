import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { StudentProgrammeScreen } from "@/features/curriculum/components/student-programme";
import { parsePositiveId } from "@/features/curriculum/curriculum";
import { getStudentProgramme } from "@/features/curriculum/queries/student-programmes";
import { getSchedule } from "@/features/schedules/queries/schedules";

export const metadata: Metadata = { title: "Course" };

// A course opens on only the list of its subjects, plus a Full mocks card when
// the course has a Full mocks section.
export default async function StudentProgrammePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireRole("student");
  const courseId = parsePositiveId((await params).id);
  if (courseId === null) notFound();

  // Null when the student does not hold this programme: RLS hides the row.
  const [view, schedule] = await Promise.all([getStudentProgramme(courseId, profile.id), getSchedule(courseId)]);
  if (!view) notFound();

  return <StudentProgrammeScreen profile={profile} schedule={schedule} view={view} />;
}
