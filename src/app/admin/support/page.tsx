import type { Metadata } from "next";

import { requireRole } from "@/features/auth/guards";
import { SupportScreen } from "@/features/support/components/inbox-screen";
import { listReports } from "@/features/support/queries";
import { parseInboxFilters, type ReportKind } from "@/features/support/support";

export const metadata: Metadata = { title: "Help and reports" };

export default async function AdminSupportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("admin");
  const params = await searchParams;
  const view: ReportKind = params.view === "mistake" ? "mistake" : "ticket";
  const filters = parseInboxFilters(view, params);
  const [tickets, mistakes] = await Promise.all([
    listReports(profile.orgId, { ...filters, kind: "ticket" }),
    listReports(profile.orgId, { ...filters, kind: "mistake" }),
  ]);
  const notice = typeof params.notice === "string" ? params.notice : undefined;
  return <SupportScreen filters={filters} mistakes={mistakes} notice={notice} profile={profile} tickets={tickets} />;
}
