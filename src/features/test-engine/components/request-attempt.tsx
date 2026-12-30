"use client";

import { SubmitButton, useSaveAction } from "@/shared/ui";

import { requestAttemptAction } from "../actions/attempt-request-actions";
import type { MockState } from "../attempt-state";
import styles from "./mock-actions.module.css";

// Shown in place of Retake once every attempt is used.
export function RequestAttempt({ compact = false, courseId, mockId, request, title }: {
  compact?: boolean;
  courseId: number | null;
  mockId: number;
  request: Extract<MockState, { kind: "done" }>["request"];
  title: string;
}) {
  const [action, { error, toast }] = useSaveAction(requestAttemptAction, {
    errors: { failed: "Your request could not be sent. Try again." },
    messages: { requested: "Request sent." },
  });

  return (
    <div className={styles.request}>
      {request === "pending" ? (
        <span className="muted small">Another attempt requested</span>
      ) : (
        <>
          {request === "declined" ? <span className="muted small">Your last request was declined</span> : null}
          <form action={action}>
            <input name="mockId" type="hidden" value={mockId} />
            {courseId ? <input name="courseId" type="hidden" value={courseId} /> : null}
            <SubmitButton compact={compact} pendingLabel="Sending…" variant="secondary">
              Request another attempt
              <span className="visually-hidden">: {title}</span>
            </SubmitButton>
          </form>
        </>
      )}
      {error}
      {toast}
    </div>
  );
}
