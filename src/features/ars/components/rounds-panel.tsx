import Link from "next/link";

import { Modal, PanelClose, PanelLink, ScrollPanel, SortableList, SubmitButton, WorkPopup } from "@/shared/ui";

import { AdminSaveForm } from "./admin-save-form";
import { createRoundAction } from "../actions/create-round";
import { deleteRoundAction } from "../actions/delete-round";
import { reorderRoundsAction } from "../actions/reorder-rounds";
import { roundErrors, roundErrorKey, roundNoticeKey, type RoundError } from "../list-params";
import type { RoundListRow } from "../queries/list-rounds";
import {
  roundNameMaxLength,
  roundPromptMaxLength,
  roundSubmissionModeLabels,
  roundSubmissionModes,
} from "../round-input";

// The short name for each mode, for a round's one-line summary. The long labels
// still explain the choice on the add form.
export const roundModeShortLabels: Record<RoundListRow["submissionMode"], string> = {
  file: "File upload",
  form: "Form",
  offline: "Off-platform",
  text: "Written answer",
};

// v9's dates: "1st Oct ’26". Rendered in IST, matching the rest of the app.
const dayFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Kolkata",
  year: "2-digit",
});

function ordinal(day: number): string {
  const tens = day % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : (["th", "st", "nd", "rd"][day % 10] ?? "th");
  return `${day}${suffix}`;
}

function formatDay(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const parts = Object.fromEntries(dayFormat.formatToParts(date).map((part) => [part.type, part.value]));
  return `${ordinal(Number(parts.day))} ${parts.month.replace("Sept", "Sep")} ’${parts.year}`;
}

function roundDates(round: RoundListRow): string {
  const opens = formatDay(round.opensAt);
  const due = formatDay(round.dueAt);
  if (opens && due) return `${opens} to ${due}`;
  if (opens) return `Opens ${opens}`;
  if (due) return `Due ${due}`;
  return "Dates not set";
}

// v9's rounds pane: one flush card of reorderable rows, numbered in the order
// students meet them. Dragging a handle saves the new order; the arrow keys do
// the same from the keyboard.
export function RoundsPanel({ courseId, rounds }: { courseId: number; rounds: RoundListRow[] }) {
  if (rounds.length === 0) {
    return (
      <section className="panel">
        <p className="panel-empty">
          No rounds yet. Add the first round, or build the whole process from a document.
        </p>
      </section>
    );
  }

  return (
    <ScrollPanel label="Rounds">
      <section className="card flush admin-ars-rounds">
        <SortableList
          action={reorderRoundsAction.bind(null, courseId)}
          items={rounds.map((round) => ({
            id: round.id,
            label: round.name,
            node: (
              <>
                <span aria-hidden="true" className="admin-ars__num" />
                <div className="grow">
                  <span className="t">{round.name}</span>
                  <span className="s">
                    {roundModeShortLabels[round.submissionMode]} · {roundDates(round)}
                  </span>
                </div>
                {round.requiresReview ? (
                  <span className="pill moss">Mentor reviews</span>
                ) : (
                  <span className="pill">Mentor records outcome</span>
                )}
                <Link
                  className="button button--ghost button--compact"
                  href={`/admin/ars/${courseId}/rounds/${round.id}`}
                >
                  Edit
                </Link>
                {/*
                  Removing stays available although v9's row has only Edit: a
                  round added by mistake must still have a way out. It keeps the
                  quiet, small shape of the row's other control.
                */}
                <PanelLink className="button button--danger button--compact" extra={{ round: round.id }} kind="modal" name="remove-round" title="Remove this round?">
                  Remove
                </PanelLink>
              </>
            ),
          }))}
          label="Rounds in this process"
        />
      </section>
    </ScrollPanel>
  );
}

// The add form includes the submission configuration and schedule.
export function AddRoundPanel({
  courseId,
  current,
  error,
}: {
  courseId: number;
  current: string | string[] | undefined;
  error: RoundError | null;
}) {
  return (
    <WorkPopup
      current={current}
      drop={[roundErrorKey, roundNoticeKey]}
      name="add-round"
      title="Add a round"
    >
      {error ? (
        <p className="notice notice--error" role="alert">
          {roundErrors[error]}
        </p>
      ) : null}

      <AdminSaveForm action={createRoundAction} className="stack-form stack-form--wide">
        <p className="muted">Choose how a student takes part in this stage.</p>
        <input name="courseId" type="hidden" value={courseId} />

        <label className="field">
          <span className="field__label">Round name</span>
          <input
            className="input"
            maxLength={roundNameMaxLength}
            name="name"
            placeholder="Mock application"
            required
            type="text"
          />
        </label>

        <fieldset className="field">
          <legend className="field__label">What the student submits</legend>
          <div className="choice-list">
            {roundSubmissionModes.map((mode, index) => (
              <label className="choice" key={mode}>
                <input
                  defaultChecked={index === 0}
                  name="submissionMode"
                  type="radio"
                  value={mode}
                />
                <span>{roundSubmissionModeLabels[mode]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="field">
          <span className="field__label">Instructions to the student</span>
          <textarea
            className="input"
            maxLength={roundPromptMaxLength}
            name="prompt"
            placeholder="What you want them to do, and anything they should know before starting."
            required
            rows={3}
          />
        </label>

        <div className="field-row">
          <label className="field">
            <span className="field__label">Opens on</span>
            <input className="input" name="opensAt" type="date" />
          </label>
          <label className="field">
            <span className="field__label">Due on</span>
            <input className="input" name="dueAt" type="date" />
          </label>
        </div>

        <label className="choice">
          <input defaultChecked name="requiresReview" type="checkbox" />
          <span>A mentor reviews this round</span>
        </label>

        <label className="field">
          <span className="field__label">
            Initial questions, one per line
            <span className="field__optional">Optional</span>
          </span>
          <textarea
            className="input"
            name="fields"
            placeholder={"Why this school?\nWhat will you contribute?"}
            rows={3}
          />
          <span className="field__hint">
            Anything typed here becomes the first page&apos;s questions. You can build the full form in{" "}
            <strong>Edit</strong>, with pages, sections, a type for every question and a preview
            of what the student sees.
          </span>
        </label>

        <SubmitButton variant="primary" pendingLabel="Adding…">
          Add round
        </SubmitButton>
      </AdminSaveForm>
    </WorkPopup>
  );
}

export function RemoveRoundModal({ courseId, current, round }: {
  courseId: number;
  current: string | undefined;
  round: RoundListRow | undefined;
}) {
  return (
    <Modal current={current} drop={["round"]} name="remove-round" title="Remove this round?">
      <AdminSaveForm action={deleteRoundAction} className="stack-form">
        {round ? (
          <>
            <p>{round.name}</p>
            <input name="courseId" type="hidden" value={courseId} />
            <input name="roundId" type="hidden" value={round.id} />
            <div className="form-actions">
              <SubmitButton variant="danger" pendingLabel="Removing…">Remove round</SubmitButton>
              <PanelClose>Cancel</PanelClose>
            </div>
          </>
        ) : <PanelClose>Back to rounds</PanelClose>}
      </AdminSaveForm>
    </Modal>
  );
}
