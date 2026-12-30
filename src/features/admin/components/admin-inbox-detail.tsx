"use client";

import type { ReactNode } from "react";

import { retryInboxCleanupAction } from "@/features/delete/actions/delete-actions";
import { decideAttemptRequestAction } from "@/features/test-engine/actions/attempt-request-actions";
import { SubmitButton, useSaveAction } from "@/shared/ui";

export function AdminInboxDetail({ attemptRequestId, children, cleanupId, heading, label }: {
  attemptRequestId?: number;
  children: ReactNode;
  cleanupId?: number;
  heading: ReactNode;
  label?: string;
}) {
  const [retry, { error, toast }] = useSaveAction(retryInboxCleanupAction, {
    errors: {
      cleanup: "The file or video could not be removed. Try again.",
      "cleanup-gone": "This cleanup is no longer available.",
      invalid: "The cleanup could not be identified.",
    },
    messages: { cleaned: "Cleanup completed." },
  });
  const [decide, decided] = useSaveAction(decideAttemptRequestAction, {
    errors: { decided: "This request was already answered.", failed: "That could not be saved. Try again." },
    messages: { approved: "One more attempt allowed.", declined: "Request declined." },
  });

  return (
    <section aria-label={label} className="card admin-inbox__detail">
      {heading}
      {children || error || decided.error ? (
        <div className="admin-inbox__body">
          {children}
          {error}
          {decided.error}
          {attemptRequestId !== undefined ? (
            <div className="admin-inbox__actions">
              {(["approved", "declined"] as const).map((decision) => (
                <form action={decide} key={decision}>
                  <input name="requestId" type="hidden" value={attemptRequestId} />
                  <input name="decision" type="hidden" value={decision} />
                  <SubmitButton pendingLabel="Saving…" variant={decision === "approved" ? "primary" : "secondary"}>
                    {decision === "approved" ? "Allow one more" : "Decline"}
                  </SubmitButton>
                </form>
              ))}
            </div>
          ) : null}
          {cleanupId !== undefined ? (
            <div className="admin-inbox__actions">
              <form action={retry}>
                <input name="cleanupId" type="hidden" value={cleanupId} />
                <SubmitButton pendingLabel="Removing…">Try again</SubmitButton>
              </form>
            </div>
          ) : null}
        </div>
      ) : null}
      {toast}
      {/* Its own fragment: both toasts carry the same key. */}
      <>{decided.toast}</>
    </section>
  );
}
