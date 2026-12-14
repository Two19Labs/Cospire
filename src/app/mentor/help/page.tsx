import type { Metadata } from "next";

import { RoleShell } from "@/features/auth/components/role-shell";
import { requireRole } from "@/features/auth/guards";
import { fileMentorTicketAction } from "@/features/support/actions";
import { maxComment } from "@/features/support/support";
import { SubmitButton, Toast } from "@/shared/ui";

export const metadata: Metadata = { title: "Help" };

// v9 `m-help`: a mentor's help ticket to the Cospire team, into the admin inbox.
export default async function MentorHelpPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("mentor");
  const { error } = await searchParams;
  const message = error === "invalid" ? "Say what you need first." : error === "failed" ? "That could not be sent. Try again in a moment." : null;
  return (
    <RoleShell description="Questions about the platform go to the Cospire team." profile={profile} title="Help">
      <section className="card" style={{ maxWidth: 640 }}>
        <form action={fileMentorTicketAction} className="stack-form">
          <label className="field" htmlFor="mh">
            <span className="field__label">What do you need?</span>
            <textarea className="input" id="mh" maxLength={maxComment} name="comment" required rows={5} />
          </label>
          {message ? <p className="form-error" role="alert">{message}</p> : null}
          <div>
            <SubmitButton pendingLabel="Sending…">Send</SubmitButton>
          </div>
        </form>
      </section>
      <Toast messages={{ sent: "Sent to the Cospire team" }} />
    </RoleShell>
  );
}
