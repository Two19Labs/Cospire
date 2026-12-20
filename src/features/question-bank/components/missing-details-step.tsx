"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import { useImportStepContext } from "@/features/import-flow/import-flow";

import type { StagedQuestion } from "../import-spec";
import {
  emptyMissingAnswers,
  findMissing,
  normaliseMissingMarks,
  type MissingDetails,
  type MissingDetailsAnswers,
  type UnknownSectionChoice,
} from "../missing-details";

// The step right after a paper is read: ask only for what the read could not
// find -- one number for marks when the paper gave none, one section for the
// questions that came back with none, and a decision for each section name the
// bank does not hold. Difficulty is never asked; the model's guess is kept and
// shown as "guessed" on review.
//
// With nothing missing this renders nothing and hands back empty answers at
// once, so the flow moves on without a stop that would only be a dead click.

export function MissingDetailsStep({
  bankSections,
  items,
  onDone,
  submitLabel,
}: {
  bankSections: string[];
  items: StagedQuestion[];
  onDone: (answers: MissingDetailsAnswers) => void;
  // Set when the form sits inside Review rather than its own step.
  submitLabel?: string;
}) {
  const missing = findMissing(items, bankSections);
  const hasMissing = missing.marks || missing.sectionless > 0 || missing.unknownSections.length > 0;
  if (!hasMissing) return <CompleteMissingDetails onDone={onDone} />;

  return (
    <MissingDetailsForm
      bankSections={bankSections}
      key={JSON.stringify([missing, bankSections])}
      missing={missing}
      onDone={onDone}
      submitLabel={submitLabel}
    />
  );
}

function CompleteMissingDetails({ onDone }: { onDone: (answers: MissingDetailsAnswers) => void }) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    onDone(emptyMissingAnswers);
  }, [onDone]);
  return null;
}

function MissingDetailsForm({
  bankSections,
  missing,
  onDone,
  submitLabel,
}: {
  bankSections: string[];
  missing: MissingDetails;
  onDone: (answers: MissingDetailsAnswers) => void;
  submitLabel?: string;
}) {
  const [marks, setMarks] = useState("");
  const [sectionlessSection, setSectionlessSection] = useState(bankSections[0] ?? "");
  const [unknownSections, setUnknownSections] = useState<Record<string, UnknownSectionChoice>>(() =>
    Object.fromEntries(missing.unknownSections.map((name) => [name, { kind: "create" }])),
  );
  const step = useImportStepContext();
  const hasBankSections = bankSections.length > 0;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const section = hasBankSections ? sectionlessSection : sectionlessSection.trim();
    if (missing.sectionless > 0 && (!section || (hasBankSections && !bankSections.includes(sectionlessSection)))) return;
    const marksAnswer = missing.marks ? normaliseMissingMarks(marks) : "";
    if (missing.marks && marksAnswer === "") return;
    onDone({
      marks: marksAnswer,
      sectionlessSection: missing.sectionless > 0 ? section : "",
      unknownSections: missing.unknownSections.length > 0 ? unknownSections : {},
    });
  }

  return (
    <form className="panel stack-form" id={submitLabel ? undefined : step?.detailsFormId} onSubmit={submit}>
      <p className="muted">The paper did not state these. Fill them in once and they apply to every question.</p>

      {missing.marks ? (
        <label className="field">
          <span className="field__label">No marks per question were found. How many marks per correct answer?</span>
          <input
            className="input"
            max={100}
            min={0.01}
            onChange={(event) => setMarks(event.target.value)}
            placeholder="e.g. 1"
            required
            step="0.01"
            type="number"
            value={marks}
          />
          <span className="field__hint">Applied to every question.</span>
        </label>
      ) : null}

      {missing.sectionless > 0 ? (
        <label className="field">
          <span className="field__label">
            {missing.sectionless} {missing.sectionless === 1 ? "question" : "questions"} came back with no section. File
            them under:
          </span>
          {hasBankSections ? (
            <select className="input" onChange={(event) => setSectionlessSection(event.target.value)} required value={sectionlessSection}>
              {bankSections.map((section) => (
                <option key={section} value={section}>
                  {section}
                </option>
              ))}
            </select>
          ) : (
            <>
              <input
                className="input"
                maxLength={60}
                onChange={(event) => setSectionlessSection(event.target.value)}
                pattern={".*\\S.*"}
                required
                type="text"
                value={sectionlessSection}
              />
              <span className="field__hint">Enter a name for the new section.</span>
            </>
          )}
        </label>
      ) : null}

      {missing.unknownSections.map((name) => {
        const choice = unknownSections[name] ?? { kind: "create" as const };
        return (
          <fieldset className="field" key={name}>
            <legend className="field__label">“{name}” is not a section in the bank yet</legend>
            <div className="toggle-list">
              <label className="choice">
                <input
                  checked={choice.kind === "under"}
                  disabled={!hasBankSections}
                  name={`missing-section-${name}`}
                  onChange={() =>
                    setUnknownSections((previous) => ({
                      ...previous,
                      [name]: { kind: "under", section: bankSections[0] ?? "" },
                    }))
                  }
                  type="radio"
                />
                <span>File under an existing section</span>
              </label>
              <label className="choice">
                <input
                  checked={choice.kind === "create"}
                  name={`missing-section-${name}`}
                  onChange={() => setUnknownSections((previous) => ({ ...previous, [name]: { kind: "create" } }))}
                  type="radio"
                />
                <span>Create a new section</span>
              </label>
            </div>
            {choice.kind === "under" ? (
              <label className="field">
                <span className="field__label">Existing section</span>
                <select
                  className="input"
                  onChange={(event) =>
                    setUnknownSections((previous) => ({
                      ...previous,
                      [name]: { kind: "under", section: event.target.value },
                    }))
                  }
                  required
                  value={choice.section}
                >
                  {bankSections.map((section) => (
                    <option key={section} value={section}>
                      {section}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <span className="field__hint">Creates a section named “{name}”.</span>
            )}
          </fieldset>
        );
      })}
      {submitLabel ? <div><button className="button" type="submit">{submitLabel}</button></div> : null}
    </form>
  );
}
