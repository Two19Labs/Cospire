"use client";

import { useActionState } from "react";

import { errorTextFor } from "@/shared/ui/action-state";
import { SubmitButton } from "@/shared/ui";
import { ActionToast, useActionOutcome } from "@/shared/ui/action-toast";

import { fileMentorTicketAction } from "../actions";
import { maxComment } from "../support";

const errors = {
  invalid: "Say what you need first.",
  failed: "That could not be sent. Try again in a moment.",
};

export function MentorTicketForm() {
  const [state, action] = useActionState(fileMentorTicketAction, null);
  const outcome = useActionOutcome([state]);
  const error = errorTextFor(state?.error, errors);
  return (
    <form action={action} className="stack-form" key={outcome.key}>
      <label className="field" htmlFor="mh">
        <span className="field__label">What do you need?</span>
        <textarea className="input" defaultValue={state?.comment ?? ""} id="mh" maxLength={maxComment} name="comment" required rows={5} />
      </label>
      {error ? <p className="notice notice--error" role="alert">{error}</p> : null}
      <ActionToast message={state?.notice === "sent" ? "Sent to the Cospire team" : null} />
      <div>
        <SubmitButton pendingLabel="Sending…">Send</SubmitButton>
      </div>
    </form>
  );
}
