import type { Metadata } from "next";

import { RoleShell } from "@/features/auth/components/role-shell";
import { requireRole } from "@/features/auth/guards";
import { MentorTicketForm } from "@/features/support/components/mentor-ticket-form";

export const metadata: Metadata = { title: "Help" };

// v9 `m-help`: a mentor's help ticket to the Cospire team, into the admin inbox.
export default async function MentorHelpPage() {
  const profile = await requireRole("mentor");
  return (
    <RoleShell profile={profile} title="Help">
      <section className="card" style={{ maxWidth: 640 }}>
        <MentorTicketForm />
      </section>
    </RoleShell>
  );
}
