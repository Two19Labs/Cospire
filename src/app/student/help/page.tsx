import type { Metadata } from "next";
import { headers } from "next/headers";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import { requireRole } from "@/features/auth/guards";
import { ReportForm } from "@/features/support/components/report-form";
import { normalisePage } from "@/features/support/support";

export const metadata: Metadata = { title: "Help" };

// A help message for a technical problem (D65). The page the student came from
// rides along, so the team can see where it went wrong.
export default async function StudentHelpPage() {
  const profile = await requireRole("student");
  const referer = (await headers()).get("referer");
  const page = referer ? normalisePage(referer) : "/student/help";
  return (
    <RoleShell profile={profile} title="Help">
      <div className="side">
        <section aria-labelledby="help-form-title" className="card help-card">
          <div className="stack">
            <div>
              <h2 className="titled" id="help-form-title"><Icon name="help" />Something not working?</h2>
              <p className="muted">
                Use this form when a page will not load, a button does not work, or something looks
                broken. Tell us what you were doing and what happened. Your message goes to the
                Cospire team, and we will get back to you by email.
              </p>
            </div>
            <ReportForm kind="ticket" page={page} />
          </div>
        </section>
        <div className="stack">
          <div className="tile">
            <p className="k">Spotted a mistake in the course?</p>
            <p className="small muted">
              Use “Report a mistake” on that page so the team knows exactly what to check.
            </p>
          </div>
          <div className="tile">
            <p className="k">Question about your application?</p>
            <p className="small muted">Ask your mentor while you work through your application.</p>
          </div>
        </div>
      </div>
    </RoleShell>
  );
}
