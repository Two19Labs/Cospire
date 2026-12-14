"use client";

import { useActionState } from "react";

import { ChatDrawing, EmptyState, SubmitButton } from "@/shared/ui";

import { fileReportAction } from "../actions";
import { initialReportState, maxComment, type ReportKind } from "../support";

// One form for both kinds: the Help page's ticket and the button's mistake
// report. The page travels as a hidden field; the server normalises it and
// takes the reporter from the session.
export function ReportForm({ kind, page }: { kind: ReportKind; page: string }) {
  const [state, action] = useActionState(fileReportAction, initialReportState);

  if (state.sent) {
    // v9 answers a ticket in place, replacing the form with its empty state.
    // The mistake report keeps its sentence, because v9 sends it as a toast.
    return kind === "ticket" ? (
      <EmptyState
        art={<ChatDrawing />}
        description="The Cospire team has it and will reply by email."
        title="Ticket raised"
      />
    ) : (
      <p className="notice notice--success" role="status">
        Thank you. The Cospire team will check it and correct it.
      </p>
    );
  }

  const id = `report-${kind}`;
  return (
    <form action={action} className="stack-form">
      <input name="kind" type="hidden" value={kind} />
      <input name="page" type="hidden" value={page} />
      <label className="field" htmlFor={id}>
        <span className="field__label">{kind === "ticket" ? "What's going wrong?" : "What looks wrong?"}</span>
        <textarea
          className="input"
          id={id}
          maxLength={maxComment}
          name="comment"
          placeholder={
            kind === "ticket"
              ? "What you were doing, what happened, and on which device"
              : "Which question or item, and what looks wrong."
          }
          required
          rows={5}
        />
      </label>
      {state.error ? <p className="form-error" role="alert">{state.error}</p> : null}
      <SubmitButton pendingLabel="Sending…">{kind === "ticket" ? "Raise a ticket" : "Send report"}</SubmitButton>
    </form>
  );
}
