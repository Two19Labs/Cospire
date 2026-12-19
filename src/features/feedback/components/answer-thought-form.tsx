"use client";

import { SubmitButton, useSaveAction } from "@/shared/ui";

import { answerThoughtAction } from "../actions";
import { statusLabels, statuses } from "../feedback";
import type { Thought } from "../store";

export function AnswerThoughtForm({ code, thought }: {
  code: string;
  thought: Pick<Thought, "id" | "reply" | "status" | "title">;
}) {
  const [action, { error, toast }] = useSaveAction(answerThoughtAction, {
    errors: { failed: "That could not be saved. Try again." },
    messages: { saved: "Answer saved" },
  });

  return (
    <form action={action} className="stack-form">
      <input name="code" type="hidden" value={code} />
      <input name="id" type="hidden" value={thought.id} />
      <p className="muted">{thought.title}</p>
      <label className="field">
        <span className="field__label">Status</span>
        <select className="input" defaultValue={thought.status} key={thought.status} name="status">
          {statuses.map((status) => (
            <option key={status} value={status}>{statusLabels[status]}</option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field__label">Your answer</span>
        <textarea
          className="input"
          defaultValue={thought.reply ?? ""}
          key={thought.reply ?? ""}
          maxLength={5000}
          name="reply"
          rows={3}
        />
      </label>
      {error}
      {toast}
      <SubmitButton pendingLabel="Saving…">Save</SubmitButton>
    </form>
  );
}
