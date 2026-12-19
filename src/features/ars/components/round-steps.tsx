"use client";

import { useActionState, useEffect, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { Button, Dialog, SubmitButton } from "@/shared/ui";
import { ActionToast, useActionOutcome } from "@/shared/ui/action-toast";
import { usePanelSaved } from "@/shared/ui/panel-frame";

import { saveRoundAction } from "../actions/submission-actions";
import type { FormStep } from "../form-schema";
import { RoundFields } from "./round-fields";

const errorMessages: Record<string, string> = {
  "already-submitted": "You have already handed this in, so it can no longer be changed.",
  "bad-date": "Check the date you entered.",
  "bad-email": "Check the email address you entered.",
  "bad-month": "Enter the month and year as YYYY-MM, for example 2025-03.",
  "bad-phone": "Enter a 10-digit Indian mobile number.",
  "bad-result":
    "A result must match its marking scheme: 0 to 100 for Percentage, 0 to 10 for CGPA, a grade such as A1 for Grades.",
  "future-date": "That date is in the future.",
  "invalid-request": "That request could not be read.",
  "missing-required": "Some required answers are still empty.",
  "no-form": "This round has nothing to fill in.",
  "not-an-option": "Choose one of the options offered.",
  "not-a-number": "That needs to be a number.",
  "not-your-turn": "Finish the earlier step first.",
  "not-found": "That round no longer exists.",
  "out-of-range": "One of the numbers or years is outside the range allowed.",
  "save-failed": "That could not be saved.",
  "too-long": "That answer is too long.",
  "too-many-words": "That answer is over the word limit.",
};

export function RoundSteps({ answer, initialStep, roundId, steps }: {
  answer: Record<string, unknown>;
  initialStep: number;
  roundId: number;
  steps: FormStep[];
}) {
  const [result, action] = useActionState(saveRoundAction, null);
  const outcome = useActionOutcome([result]);
  const [manualStep, setManualStep] = useState<{ index: number; outcomeKey: number } | null>(null);
  const requestedStep = manualStep?.outcomeKey === outcome.key ? manualStep.index : result?.step ?? initialStep;
  const index = Math.min(Math.max(requestedStep, 0), steps.length - 1);
  const step = steps[index];
  const changedOn = useRef<number | null>(null);
  const [discardTo, setDiscardTo] = useState<number | null>(null);
  const values = result?.step === index && manualStep?.outcomeKey !== outcome.key ? result.values : undefined;
  const isLast = index === steps.length - 1;
  const markClean = usePanelSaved();

  useEffect(() => {
    if (result?.notice) markClean();
  }, [markClean, result]);

  function selectStep(event: MouseEvent<HTMLAnchorElement>, position: number) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (changedOn.current === outcome.key || values) {
      setDiscardTo(position);
      return;
    }
    changeStep(position);
  }

  function changeStep(position: number) {
    changedOn.current = null;
    setDiscardTo(null);
    setManualStep({ index: position, outcomeKey: outcome.key });
    markClean();
  }

  const href = (position: number) => `/student/ars/${roundId}?panel=round&step=${position + 1}`;
  return (
    <div className="round-card">
      {steps.length > 1 ? (
        <ol aria-label="Steps" className="wiz">
          {steps.map((entry, position) => (
            <li aria-current={position === index ? "step" : undefined} className={position === index ? "on" : position < index ? "dn" : ""} key={position}>
              {position < index ? (
                <Link href={href(position)} onClick={(event) => selectStep(event, position)}>
                  <b><Icon name="check" /></b>
                  {entry.title}
                </Link>
              ) : <span><b>{position + 1}</b>{entry.title}</span>}
            </li>
          ))}
        </ol>
      ) : null}
      <div className="round-card__head">
        <div><h3>{step.title}</h3>{step.subtitle ? <p className="muted">{step.subtitle}</p> : null}</div>
        {steps.length > 1 ? <p className="muted small">Step {index + 1} of {steps.length}</p> : null}
      </div>
      {result?.error && manualStep?.outcomeKey !== outcome.key ? <p className="form-error" role="alert">{errorMessages[result.error] ?? errorMessages["save-failed"]}{result.missingStep ? ` Check step ${result.missingStep}.` : ""}</p> : null}
      <ActionToast key={outcome.key} message={result?.notice === "saved" ? "Progress saved" : null} />
      <form action={action} className="round-form stack-form stack-form--wide" key={`${index}-${outcome.key}`} onChange={(event) => {
        if (event.target instanceof HTMLInputElement && event.target.type === "file") return;
        changedOn.current = outcome.key;
      }}>
        <input name="roundId" type="hidden" value={roundId} />
        <input name="stepIndex" type="hidden" value={index} />
        <input name="intent" type="hidden" value={isLast ? "submit" : "draft"} />
        <RoundFields
          answer={{ ...answer, ...values }}
          onUploadSettled={() => {
            if (changedOn.current !== outcome.key && !values) markClean();
          }}
          roundId={roundId}
          step={step}
        />
        <div className="form-actions form-actions--split">
          {index > 0 ? (
            <Link className="button button--ghost" href={href(index - 1)} onClick={(event) => selectStep(event, index - 1)} rel="prev">Back</Link>
          ) : <span />}
          <SubmitButton pendingLabel={isLast ? "Handing in…" : "Saving…"}>
            {isLast ? "Hand in" : "Save and continue"}
            {isLast ? null : <Icon name="arrow" />}
          </SubmitButton>
        </div>
      </form>
      <div onKeyDown={(event) => {
        if (event.key === "Escape") event.stopPropagation();
      }}>
        <Dialog onOpenChange={(open) => { if (!open) setDiscardTo(null); }} open={discardTo !== null} title="Discard unsaved answers?">
          <div className="form-actions">
            <Button onClick={() => setDiscardTo(null)} variant="secondary">Keep editing</Button>
            <Button onClick={() => { if (discardTo !== null) changeStep(discardTo); }} variant="danger">Discard answers</Button>
          </div>
        </Dialog>
      </div>
    </div>
  );
}
