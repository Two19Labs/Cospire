"use client";

import type { ReactNode } from "react";

import { retryInboxCleanupAction } from "@/features/delete/actions/delete-actions";
import { SubmitButton, useSaveAction } from "@/shared/ui";

export function AdminInboxDetail({ children, cleanupId, heading, label }: {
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

  return (
    <section aria-label={label} className="card admin-inbox__detail">
      {heading}
      {children || error ? (
        <div className="admin-inbox__body">
          {children}
          {error}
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
    </section>
  );
}
