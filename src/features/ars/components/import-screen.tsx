"use client";

import { useActionState, useEffect, useRef } from "react";

import { PanelClose, SubmitButton } from "@/shared/ui";
import { useActionOutcome } from "@/shared/ui/action-toast";
import { usePanelSaved } from "@/shared/ui/panel-frame";

import { CopyButton } from "@/shared/ui";

import {
  createImportedProcessAction,
  previewImportAction,
} from "../actions/import-process";
import { initialImportState } from "../import-state";
import type { ImportedRound } from "../import-spec";
import { roundSubmissionModeLabels, formatRoundDay } from "../round-input";

// The paste-to-build screen.
//
// A Client Component only because of `useActionState`, which is what lets the
// parse result render in place instead of travelling through the query string --
// a parsed process is far too large for a URL, and putting any of it there would
// mean reflecting pasted text back into a page.
//
// It still works with JavaScript switched off. `useActionState` posts the form
// natively in that case and the returned state renders from the server's
// response, which is the same progressive-enhancement path the login form uses.
//
// The prompt sits in a read-only textarea, so it is selectable and copyable with
// or without scripting; the copy button beside it is the convenience on top.

interface ImportScreenProps {
  courseId: number;
  courseTitle: string;
  existingRoundCount: number;
  prompt: string;
}

function RoundCard({ round, index }: { round: ImportedRound; index: number }) {
  const opens = formatRoundDay(round.opensAt);
  const due = formatRoundDay(round.dueAt);

  return (
    <article className="panel">
      <header>
        <h3>
          {index + 1}. {round.name}{" "}
          {round.pending ? <span className="pill">Not live yet</span> : null}
        </h3>
        <p className="muted">
          {roundSubmissionModeLabels[round.submissionMode]}
          {round.fieldCount > 0
            ? ` · ${round.fieldCount} question${round.fieldCount === 1 ? "" : "s"}`
            : ""}
          {round.requiresReview ? " · a mentor reviews it" : " · no mentor review"}
        </p>
        <p className="muted">
          {opens ? `Opens ${opens}` : "No opening date"} ·{" "}
          {due ? `Due ${due}` : "no deadline"}
        </p>
      </header>

      <p>{String(round.config.prompt ?? "")}</p>

      {round.notes.length > 0 ? (
        <ul className="muted">
          {round.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      ) : null}

      {round.spec
        ? round.spec.steps.map((step) => (
            <div key={step.key}>
              <h4>{step.title}</h4>
              {step.sections.map((section, sectionIndex) => (
                <div key={`${step.key}-${sectionIndex}`}>
                  {section.title ? <p className="muted">{section.title}</p> : null}
                  <ul>
                    {section.fields.map((field) => (
                      <li key={field.key}>
                        {field.label}{" "}
                        <span className="muted">
                          ({field.type.replace(/_/g, " ")}
                          {field.required ? ", required" : ", optional"}
                          {field.wordLimit ? `, ${field.wordLimit} words` : ""}
                          {field.options ? `, ${field.options.length} options` : ""})
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ))
        : null}
    </article>
  );
}

export function ImportScreen({
  courseId,
  courseTitle,
  existingRoundCount,
  prompt,
}: ImportScreenProps) {
  const [state, action] = useActionState(previewImportAction, initialImportState);
  const [createState, createAction] = useActionState(
    createImportedProcessAction,
    initialImportState,
  );

  const previewResult = state === initialImportState ? null : state;
  const createResult = createState === initialImportState ? null : createState;
  const { state: outcome, key } = useActionOutcome([previewResult, createResult]);
  const { pasted, problems, programmeName, rounds } = outcome ?? initialImportState;
  const markClean = usePanelSaved();
  const completion = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (createState.notice) {
      markClean();
      completion.current?.querySelector("a")?.focus();
    }
  }, [createState.notice, markClean]);

  if (createState.notice) {
    return (
      <div className="stack-form" ref={completion}>
        <p className="notice notice--success" role="status">Process imported.</p>
        <PanelClose>Done</PanelClose>
      </div>
    );
  }

  return (
    <div className="stack">
      <details className="panel" key={key} open={!rounds?.length}>
        <summary>Prepare and paste the process</summary>
        <div className="stack-form">
          <p className="muted">
            Paste it into the model, attach or paste the document underneath it, and send.
          </p>
          <textarea
            aria-label="The prompt to copy"
            className="input input--code"
            readOnly
            rows={10}
            value={prompt}
          />
          <div className="toolbar">
            <CopyButton label="Copy the prompt" text={prompt} />
          </div>
          <p className="muted">
            Copy the prompt with the button (or select the box and copy it). The model&apos;s answer will be a
            block of JSON — copy the whole of it, including the curly braces.
          </p>
        </div>

        <form action={action} className="stack-form">
          <label className="field">
            <span className="visually-hidden">The model&apos;s answer</span>
            <textarea
              className="input input--code"
              defaultValue={pasted}
              name="pasted"
              placeholder={'{\n  "programme": "…",\n  "rounds": [ … ]\n}'}
              required
              rows={10}
            />
          </label>
          <SubmitButton pendingLabel="Reading…">Read this</SubmitButton>
        </form>
      </details>

      {problems.length > 0 ? (
        <section className="panel" role="alert">
          <h2>That could not be used</h2>
          <ul className="form-error">
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
          <p className="muted">
            Fix the points above — usually by telling the
            model about them and pasting its new answer.
          </p>
        </section>
      ) : null}

      {rounds && rounds.length > 0 ? (
        <>
          <section className="panel">
            <h2>Review the rounds</h2>
            <p>
              This will create <strong>{rounds.length}</strong> round
              {rounds.length === 1 ? "" : "s"} in <strong>{courseTitle}</strong>.
            </p>
            {existingRoundCount > 0 ? (
              <p className="notice notice--warn">
                This process already has {existingRoundCount} round
                {existingRoundCount === 1 ? "" : "s"}. Importing{" "}
                <strong>removes {existingRoundCount === 1 ? "it" : "them"}</strong> and
                replaces {existingRoundCount === 1 ? "it" : "them"} with what is below.
                If a student has already answered any of them, nothing will be changed
                and you will be told.
              </p>
            ) : null}
            {programmeName ? (
              <p className="muted">The document called this “{programmeName}”.</p>
            ) : null}
          </section>

          {rounds.map((round, index) => (
            <RoundCard index={index} key={round.name} round={round} />
          ))}

          <form action={createAction} className="panel stack-form">
            <input name="courseId" type="hidden" value={courseId} />
            {/*
              The paste travels again, and the server parses it again. The
              preview above is never the thing that gets written -- it came from
              the browser, and a Server Action is a public endpoint.
            */}
            <input name="pasted" type="hidden" value={pasted} />
            <SubmitButton pendingLabel="Creating…">
              {existingRoundCount > 0
                  ? `Replace ${existingRoundCount} round${existingRoundCount === 1 ? "" : "s"} with these ${rounds.length}`
                  : `Create these ${rounds.length} round${rounds.length === 1 ? "" : "s"}`}
            </SubmitButton>
            <p className="muted">
              You can edit every round afterwards, exactly as if you had built it by
              hand.
            </p>
          </form>
        </>
      ) : null}
    </div>
  );
}
