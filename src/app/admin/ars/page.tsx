import type { Metadata } from "next";

import { AdminProcesses } from "@/features/ars/components/admin-processes";
import { listAdminProcesses } from "@/features/ars/queries/list-processes";
import { requireRole } from "@/features/auth/guards";
import { parseCourseListError, parseCourseNotice } from "@/features/curriculum/list-params";
import { firstParam } from "@/shared/ui";

export const metadata: Metadata = { title: "ARS processes" };

export default async function AdminArsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("admin");
  const query = await searchParams;

  return (
    <AdminProcesses
      error={parseCourseListError(firstParam(query.error))}
      notice={parseCourseNotice(firstParam(query.notice))}
      // `?view=add` was the old full-page create form; it now opens the panel.
      panel={firstParam(query.panel) ?? (query.view === "add" ? "new-process" : undefined)}
      processes={await listAdminProcesses()}
      profile={profile}
    />
  );
}
