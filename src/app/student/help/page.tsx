import type { Metadata } from "next";
import { headers } from "next/headers";

import { RoleShell } from "@/features/auth/components/role-shell";
import { requireRole } from "@/features/auth/guards";
import { ReportForm } from "@/features/support/components/report-form";
import { normalisePage } from "@/features/support/support";

export const metadata: Metadata = { title: "Help" };

// A help ticket for a technical problem (D65). The page the student came from
// rides along, so the team can see where it went wrong.
export default async function StudentHelpPage() {
  const profile = await requireRole("student");
  const referer = (await headers()).get("referer");
  const page = referer ? normalisePage(referer) : "/student/help";
  return (
    <RoleShell description="Tell the Cospire team what is not working." profile={profile} title="Help">
      <div className="side">
        <section className="card help-card">
          <ReportForm kind="ticket" page={page} />
        </section>
        <div className="stack">
          <div className="tile">
            <p className="k">Content mistake?</p>
            <p className="small muted">Use “Report a mistake” at the bottom right of any page instead.</p>
          </div>
          <div className="tile">
            <p className="k">Admissions question?</p>
            <p className="small muted">Ask your mentor on your round.</p>
          </div>
        </div>
      </div>
    </RoleShell>
  );
}
