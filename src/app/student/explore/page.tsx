import type { Metadata } from "next";

import { RoleShell } from "@/features/auth/components/role-shell";
import { requireRole } from "@/features/auth/guards";
import { DeskDrawing, EmptyState } from "@/shared/ui";

export const metadata: Metadata = { title: "Explore courses" };

// Placeholder: what this screen does is an open question with the Client (N20).
// v9 lists other colleges' courses with an "Ask to join" button; the platform
// stores no catalogue of courses a student does not hold (RLS hides them) and no
// join request, so there is nothing to list yet.
export default async function StudentExplorePage() {
  const profile = await requireRole("student");
  return (
    <RoleShell profile={profile} title="Explore Courses">
      <EmptyState
        art={<DeskDrawing />}
        description="Other Cospire courses will be listed here. To join one, contact the Cospire team."
        title="Nothing to explore yet."
      />
    </RoleShell>
  );
}
