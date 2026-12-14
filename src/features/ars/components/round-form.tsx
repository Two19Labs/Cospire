import Link from "next/link";

import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";

import { saveDraftAction, submitRoundAction } from "../actions/submission-actions";
import { type FormField, type FormSection } from "../form-schema";
import type { RoundForStudent } from "../queries/student-process";
import { FileUploadField } from "./file-upload-field";
import { Icon } from "@/features/auth/components/icon";
import { CollegeLogo, EmptyState, SentDrawing, SubmitButton } from "@/shared/ui";

// One student route rendering whichever shape the round declares, per the ARS
// design: `submission_mode` plus `config` describe the form, and this walks it.
// Adding a round is data entry, not a new screen.
//
// Server Components and plain forms throughout, so the no-JavaScript path is the
// only path. The word counter is the one thing that would want script, and it is
// rendered from the saved answer rather than a live count for that reason.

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

// Every field renders as one `.field` block: a label above its control, never
// beside it. Before this they were emitted as bare <label> and <input>
// siblings with no wrapper and no classes, so the grid laid them out inline and
// a four-page application read as one run-on line of boxes.
// A section shown only for some answers is hidden by CSS rather than script:
// `:has()` sees which option is chosen, so the page reacts as the student picks
// and still works with JavaScript off. A browser without `:has()` shows every
// section, and the server drops whatever a hidden section posted.
function cssString(value: string): string {
  return `"${value.replace(/[\\"<>\n\r]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `)}"`;
}

function showWhenCss(sections: FormSection[]): string {
  return sections
    .map((section, index) => {
      const rule = section.showWhen;
      if (!rule) return "";
      const value = cssString("equals" in rule ? rule.equals : rule.notEquals);
      const chosen = `[name="${rule.field}"][value=${value}]:checked, [name="${rule.field}"] option[value=${value}]:checked`;
      const when = "equals" in rule ? `:not(:has(${chosen}))` : `:has(${chosen})`;
      return `.round-form${when} [data-section="${index}"] { display: none; }`;
    })
    .join(" ");
}

// India's date, matching the server's check on a date that may not be future.
function todayInIndia(): string {
  return new Date(Date.now() + (5 * 60 + 30) * 60_000).toISOString().slice(0, 10);
}

const shortMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// A date as v9 prints it under a round's heading ("5th Dec ’26"), in IST by the
// same fixed offset the server uses.
function formatShortDay(value: string | null): string | null {
  if (!value) return null;
  const shifted = new Date(new Date(value).getTime() + 5.5 * 60 * 60 * 1000);
  const day = shifted.getUTCDate();
  const rest = day % 100;
  const suffix = rest >= 11 && rest <= 13 ? "th" : day % 10 === 1 ? "st" : day % 10 === 2 ? "nd" : day % 10 === 3 ? "rd" : "th";
  const year = String(shifted.getUTCFullYear()).slice(-2);
  return `${day}${suffix} ${shortMonths[shifted.getUTCMonth()]} ’${year}`;
}

// Words in the saved draft, for the counter under a long answer (v9 "59 of 500
// words"). Static, because the page works without JavaScript.
function countWords(value: unknown): number {
  return typeof value === "string" ? value.trim().split(/\s+/).filter(Boolean).length : 0;
}

function Field({
  conditional,
  field,
  roundId,
  value,
}: {
  conditional: boolean;
  field: FormField;
  roundId: number;
  value: unknown;
}) {
  const id = `f-${field.key}`;
  // A hidden required input would stop the browser submitting at all, so a
  // conditional section leaves "required" to the server.
  const common = { id, name: field.key, required: field.required && !conditional };
  const optional = field.required ? null : <span className="field__optional">Optional</span>;
  const hint = field.helpText ? <p className="field__hint">{field.helpText}</p> : null;

  if (field.type === "score_list") {
    return (
      <fieldset className="field">
        <legend className="field__label">
          {field.label}
          {optional}
        </legend>
        {hint}
        <div className="field-row">
          {(field.options ?? []).map((option) => {
            const stored =
              typeof value === "object" && value !== null ? (value as Record<string, string>) : {};
            return (
              <label className="field" htmlFor={`${id}-${option}`} key={option}>
                <span className="field__label">{option}</span>
                <input
                  className="input"
                  defaultValue={stored[option] ?? ""}
                  id={`${id}-${option}`}
                  name={`${field.key}::${option}`}
                  placeholder="Score"
                  type="text"
                />
              </label>
            );
          })}
        </div>
      </fieldset>
    );
  }

  const label = (
    <label className="field__label" htmlFor={id}>
      {field.label}
      {optional}
    </label>
  );

  if (field.type === "long_text") {
    return (
      <div className="field">
        {label}
        {hint}
        <textarea
          {...common}
          className="input input--area"
          defaultValue={typeof value === "string" ? value : ""}
          placeholder={field.placeholder}
          rows={8}
        />
        {field.wordLimit ? (
          <p className="field__hint">{countWords(value)} of {field.wordLimit} words</p>
        ) : null}
      </div>
    );
  }

  if (field.type === "select") {
    return (
      <div className="field">
        {label}
        <select {...common} className="input" defaultValue={typeof value === "string" ? value : ""}>
          <option value="">Select…</option>
          {(field.options ?? []).map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        {hint}
      </div>
    );
  }

  if (field.type === "radio" || field.type === "single_choice") {
    return (
      <fieldset className="field">
        <legend className="field__label">
          {field.label}
          {optional}
        </legend>
        <div className="choice-list">
          {(field.options ?? []).map((option) => (
            <label className="choice" htmlFor={`${id}-${option}`} key={option}>
              <input
                defaultChecked={value === option}
                id={`${id}-${option}`}
                name={field.key}
                type="radio"
                value={option}
              />
              <span>{option}</span>
            </label>
          ))}
        </div>
        {hint}
      </fieldset>
    );
  }

  if (field.type === "checkbox") {
    return (
      <div className="field">
        <label className="choice" htmlFor={id}>
          <input defaultChecked={value === true} id={id} name={field.key} type="checkbox" />
          <span>{field.label}</span>
        </label>
        {hint}
      </div>
    );
  }

  if (field.type === "file") {
    return <FileUploadField field={field} roundId={roundId} value={value} />;
  }

  const inputType =
    field.type === "date"
      ? "date"
      : field.type === "number"
        ? "number"
        : field.type === "month_year"
          ? "month"
          : field.format === "email"
            ? "email"
            : field.format === "phone"
              ? "tel"
              : "text";
  const bounds =
    field.type === "number"
      ? { max: field.max, min: field.min, step: "any" }
      : field.type === "month_year"
        ? {
            max: field.max === undefined ? undefined : `${field.max}-12`,
            min: field.min === undefined ? undefined : `${field.min}-01`,
          }
        : field.type === "date" && field.pastOnly
          ? { max: todayInIndia() }
          : {};

  return (
    <div className="field">
      {label}
      <input
        {...common}
        className="input"
        defaultValue={
          typeof value === "string" || typeof value === "number" ? String(value) : ""
        }
        disabled={Boolean(field.prefill)}
        placeholder={field.placeholder ?? (field.type === "month_year" ? "YYYY-MM" : undefined)}
        type={inputType}
        {...bounds}
      />
      {/* A prefilled field is filled from the account and disabled, so say why
          rather than leaving the student wondering why they cannot type. */}
      {field.prefill ? (
        <p className="field__hint">Taken from your account.</p>
      ) : (
        hint
      )}
    </div>
  );
}

export function RoundForm({
  error,
  notice,
  profile,
  round,
  stepIndex,
}: {
  error: string | null;
  notice: string | null;
  profile: Profile;
  round: RoundForStudent;
  stepIndex: number;
}) {
  const locked = round.status === "submitted" || round.status === "reviewed";

  return (
    <RoleShell
      actions={
        notice === "saved" ? (
          <span className="pill moss">
            <Icon name="check" />
            Saved just now
          </span>
        ) : undefined
      }
      back={{ href: "/student/ars", label: round.courseTitle }}
      description={
        <span className="meta">
          <span>
            <CollegeLogo size="sm" title={round.courseTitle} />
            {round.courseTitle}
          </span>
          {round.dueAt ? (
            <span>
              <Icon name="cal" />
              due {formatShortDay(round.dueAt)}
            </span>
          ) : null}
        </span>
      }
      profile={profile}
      title={round.name}
    >
      {error ? (
        <p className="form-error" role="alert">{errorMessages[error] ?? errorMessages["save-failed"]}</p>
      ) : null}

      {round.submissionMode === "offline" ? (
        <section className="card round-card">
          <h2>{round.name}</h2>
          <p className="muted">
            This step happens off the platform. Your mentor will confirm the arrangements and
            record the outcome here afterwards.
          </p>
        </section>
      ) : locked ? (
        <EmptyState
          art={<SentDrawing />}
          description={
            <>
              {round.status === "reviewed" ? "Your mentor has reviewed this." : "Your mentor will review this."}
              {round.isLate ? " It was submitted after the deadline." : ""}
            </>
          }
          title="Handed in"
        >
          <Link className="button button--primary" href="/student/ars">
            Back to your journey
          </Link>
        </EmptyState>
      ) : !round.spec ? (
        <section className="card round-card">
          <h2>Nothing to fill in</h2>
          <p className="muted">This round has no questions set up yet.</p>
        </section>
      ) : (
        (() => {
          const steps = round.spec.steps;
          const index = Math.min(Math.max(stepIndex, 0), steps.length - 1);
          const step = steps[index];
          const isLast = index === steps.length - 1;

          return (
            <>
            {/* v9's step bar. A step already filled is a link back to it;
                going forward is the form's "Save & continue", which saves
                first, so a later step is never a bare link. */}
            {steps.length > 1 ? (
              <ol aria-label="Steps" className="wiz">
                {steps.map((entry, position) => (
                  <li aria-current={position === index ? "step" : undefined} className={position === index ? "on" : position < index ? "dn" : ""} key={entry.title}>
                    {position < index ? (
                      <Link href={`/student/ars/${round.roundId}?step=${position + 1}`}>
                        <b>
                          <Icon name="check" />
                        </b>
                        {entry.title}
                      </Link>
                    ) : (
                      <span>
                        <b>{position + 1}</b>
                        {entry.title}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            ) : null}
            <section className="card round-card">
              <div className="round-card__head">
                <div>
                  <h2>{step.title}</h2>
                  {step.subtitle ? <p className="muted">{step.subtitle}</p> : null}
                </div>
                {steps.length > 1 ? (<p className="muted small">Step {index + 1} of {steps.length}</p>) : null}
              </div>

              <form action={isLast ? submitRoundAction : saveDraftAction} className="round-form stack-form stack-form--wide">
                {step.sections.some((section) => section.showWhen) ? (
                  // Raw, because React would entity-escape the quotes the
                  // selectors need. `cssString` hex-escapes < > " and newlines.
                  <style dangerouslySetInnerHTML={{ __html: showWhenCss(step.sections) }} />
                ) : null}
                <input name="roundId" type="hidden" value={round.roundId} />
                <input name="stepIndex" type="hidden" value={index} />

                {step.sections.map((section, sectionIndex) => (
                  <section
                    className="form-section"
                    data-section={section.showWhen ? sectionIndex : undefined}
                    key={section.title ?? sectionIndex}
                  >
                    {section.title ? (
                      <h3 className="form-section__title">{section.title}</h3>
                    ) : null}
                    {section.description ? (
                      <p className="muted">{section.description}</p>
                    ) : null}
                    {section.fields.length > 0 ? (
                      <div className="form-fields">
                        {section.fields.map((field) => (
                          <Field
                            conditional={Boolean(section.showWhen)}
                            field={field}
                            key={field.key}
                            roundId={round.roundId}
                            value={round.answer[field.key]}
                          />
                        ))}
                      </div>
                    ) : null}
                  </section>
                ))}

                <div className="form-actions form-actions--split">
                  {index > 0 ? (
                    <Link className="button button--ghost" href={`/student/ars/${round.roundId}?step=${index}`} rel="prev">
                      Back
                    </Link>
                  ) : (
                    <span />
                  )}
                  <SubmitButton pendingLabel={isLast ? "Handing in…" : "Saving…"} variant="primary">
                    {isLast ? "Hand in" : "Save and continue"}
                    {isLast ? null : <Icon name="arrow" />}
                  </SubmitButton>
                </div>
              </form>
            </section>
            </>
          );
        })()
      )}
    </RoleShell>
  );
}
