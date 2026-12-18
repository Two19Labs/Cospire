"use client";

import { SubmitButton } from "@/shared/ui";
import { useSaveAction } from "@/shared/ui/action-toast";

import { fileMentorTicketAction } from "../actions";
import { maxComment } from "../support";

const errors = {
  invalid: "Say what you need first.",
  failed: "That could not be sent. Try again in a moment.",
};
const messages = { sent: "Sent to the Cospire team" };

export function MentorTicketForm() {
  const [action, outcome] = useSaveAction(fileMentorTicketAction, { errors, messages });
  return (
    <form action={action} className="stack-form">
      <label className="field" htmlFor="mh">
        <span className="field__label">What do you need?</span>
        <textarea className="input" id="mh" maxLength={maxComment} name="comment" required rows={5} />
      </label>
      {outcome.error}
      {outcome.toast}
      <div>
        <SubmitButton pendingLabel="Sending…">Send</SubmitButton>
      </div>
    </form>
  );
}
