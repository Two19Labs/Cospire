import type { Metadata } from "next";

import { requireRole } from "@/features/auth/guards";
import { parsePage } from "@/features/ars-report/list-params";
import { StudentsScreen } from "@/features/mentor/components/students-screen";
import { cleanSearch, listMyStudents } from "@/features/mentor/queries/students";

export const metadata: Metadata = { title: "My students" };

export default async function MentorStudentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("mentor");
  const query = await searchParams;
  const q = cleanSearch(query.q);
  const students = await listMyStudents({ page: parsePage(query.page), q });
  return <StudentsScreen profile={profile} q={q} students={students} />;
}
