import type { Metadata } from "next";

import { AdminInbox } from "@/features/admin/components/admin-inbox";
import { loadAdminTotals, loadInbox } from "@/features/admin/queries/inbox";
import { requireRole } from "@/features/auth/guards";

export const metadata: Metadata = { title: "Inbox" };

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("admin");
  const [items, totals, params] = await Promise.all([loadInbox(profile.orgId), loadAdminTotals(), searchParams]);
  return (
    <AdminInbox
      items={items}
      panel={typeof params.panel === "string" ? params.panel : undefined}
      profile={profile}
      selected={typeof params.item === "string" ? params.item : undefined}
      totals={totals}
    />
  );
}
