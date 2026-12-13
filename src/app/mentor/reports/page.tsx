import type { Metadata } from "next";

import { parsePage } from "@/features/ars-report/list-params";
import { MentorReports } from "@/features/ars-report/components/mentor-reports";
import { requireRole } from "@/features/auth/guards";
import { listReportRows } from "@/features/mentor/queries/reports";

export const metadata: Metadata = { title: "Readiness reports" };

export default async function MentorReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("mentor");
  const query = await searchParams;
  const view = Array.isArray(query.view) ? query.view[0] : query.view;
  return <MentorReports page={parsePage(query.page)} profile={profile} rows={await listReportRows()} view={view} />;
}
