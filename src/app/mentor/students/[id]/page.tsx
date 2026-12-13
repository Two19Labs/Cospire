import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { StudentDetailScreen } from "@/features/mentor/components/student-detail-screen";
import { getMyStudent } from "@/features/mentor/queries/students";

export const metadata: Metadata = { title: "Student" };

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function MentorStudentPage({ params }: { params: Promise<{ id: string }> }) {
  const profile = await requireRole("mentor");
  const { id } = await params;
  if (!uuidPattern.test(id)) notFound();
  // Null for a student who is not this mentor's: the database shows them nothing.
  const student = await getMyStudent(id);
  if (!student) notFound();
  return <StudentDetailScreen profile={profile} student={student} />;
}
