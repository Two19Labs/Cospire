import type { Metadata } from "next";

import { requireRole } from "@/features/auth/guards";
import { StudentProcesses } from "@/features/ars/components/student-process";
import { listStudentProcesses } from "@/features/ars/queries/student-process";
import { listStudentReports } from "@/features/ars-report/queries/list-reports";

export const metadata: Metadata = { title: "Application readiness" };

export default async function StudentArsPage() {
  const profile = await requireRole("student");
  // The released reports belong to a process by its course title; the report
  // list is the only place the platform joins a report to a student's process.
  const [processes, reports] = await Promise.all([listStudentProcesses(), listStudentReports({ page: 1 })]);
  return <StudentProcesses processes={processes} profile={profile} reports={reports.rows} />;
}
