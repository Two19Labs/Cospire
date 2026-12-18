import type { FormField, FormSection, FormStep } from "../form-schema";

import { FileUploadField } from "./file-upload-field";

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

// Words in the saved draft, for the counter under a long answer (v9 "59 of 500
// words"). Static, because the page works without JavaScript.
function countWords(value: unknown): number {
  return typeof value === "string" ? value.trim().split(/\s+/).filter(Boolean).length : 0;
}

function Field({
  conditional,
  field,
  onUploadSettled,
  roundId,
  value,
}: {
  conditional: boolean;
  field: FormField;
  onUploadSettled: () => void;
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
    return <FileUploadField field={field} onSettled={onUploadSettled} roundId={roundId} value={value} />;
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

export function RoundFields({ answer, onUploadSettled, roundId, step }: {
  answer: Record<string, unknown>;
  onUploadSettled: () => void;
  roundId: number;
  step: FormStep;
}) {
  return (
    <>
      {step.sections.some((section) => section.showWhen) ? (
        // Raw, because React would entity-escape the quotes the
        // selectors need. `cssString` hex-escapes < > " and newlines.
        <style dangerouslySetInnerHTML={{ __html: showWhenCss(step.sections) }} />
      ) : null}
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
                  onUploadSettled={onUploadSettled}
                  roundId={roundId}
                  value={answer[field.key]}
                />
              ))}
            </div>
          ) : null}
        </section>
      ))}
    </>
  );
}
