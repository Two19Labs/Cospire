import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { StudentDetailScreen } from "@/features/mentor/components/student-detail-screen";
import { getMyStudent } from "@/features/mentor/queries/students";
import { firstParam } from "@/shared/ui";

export const metadata: Metadata = { title: "Student" };

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function MentorStudentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("mentor");
  const { id } = await params;
  const query = await searchParams;
  if (!uuidPattern.test(id)) notFound();
  // Null for a student who is not this mentor's: the database shows them nothing.
  const student = await getMyStudent(id);
  if (!student) notFound();
  return <StudentDetailScreen profile={profile} student={student} tab={firstParam(query.tab)} />;
}
