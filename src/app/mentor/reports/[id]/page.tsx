import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ReportEditor } from "@/features/ars-report/components/report-editor";
import { getReport } from "@/features/ars-report/queries/get-report";
import { requireRole } from "@/features/auth/guards";
import { firstParam } from "@/shared/ui";

export const metadata: Metadata = { title: "ARS report" };

export default async function MentorReportPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const profile = await requireRole("mentor");
  const { id } = await params;
  if (!/^[1-9]\d*$/.test(id)) notFound();
  const report = await getReport(Number(id));
  if (!report) notFound();
  const query = await searchParams;
  return <ReportEditor error={firstParam(query.error)} panel={firstParam(query.panel)} profile={profile} report={report} />;
}
