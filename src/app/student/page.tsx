import type { Metadata } from "next";

import { requireRole } from "@/features/auth/guards";
import { listStudentProcesses } from "@/features/ars/queries/student-process";
import { listStudentReports } from "@/features/ars-report/queries/list-reports";
import { listStudentProgrammes } from "@/features/curriculum/queries/student-programmes";
import { getHomePractice } from "@/features/student/queries/home-practice";
import { StudentHome } from "@/features/student/components/student-home";

export const metadata: Metadata = { title: "Home" };

export default async function StudentPage() {
  const profile = await requireRole("student");
  // Four independent reads, side by side. Reports only supply each process's
  // released score; the reports themselves are listed under Application readiness.
  const [reports, programmes, processes, practice] = await Promise.all([
    listStudentReports({ page: 1 }),
    listStudentProgrammes(1, profile.id),
    listStudentProcesses(),
    getHomePractice(),
  ]);
  return <StudentHome practice={practice} processes={processes} profile={profile} programmes={programmes} reports={reports} />;
}
