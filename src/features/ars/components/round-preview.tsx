import { Icon } from "@/features/auth/components/icon";

import type { FormField, FormSpec } from "../form-schema";
import { formatRoundDay } from "../round-input";

// What the student will see, rendered from the same spec the builder is editing
// (v9 "Student preview").
//
// The controls are disabled copies rather than the student form component
// itself, because that component carries live Server Actions: dropping it into
// an admin page would give the admin buttons that submit as though they were the
// student. The shapes, the order and the wording are the student's.

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// A stored instant as the day an admin meant, as v9 prints it in the settings
// card: "10 Nov 2026".
export function dayLabel(raw: string | null): string | null {
  const day = formatRoundDay(raw);
  if (!day) return null;
  const [year, month, date] = day.split("-").map(Number);
  return `${date} ${months[month - 1]} ${year}`;
}

// And as v9 prints a deadline under the student's heading: "5th Dec ’26".
function dueLabel(dueAt: string | null): string | null {
  const day = formatRoundDay(dueAt);
  if (!day) return null;
  const [year, month, date] = day.split("-").map(Number);
  const suffix = date >= 11 && date <= 13 ? "th" : (["th", "st", "nd", "rd"][date % 10] ?? "th");
  return `${date}${suffix} ${months[month - 1]} ’${String(year).slice(2)}`;
}

function fileHint(field: FormField): string {
  const kinds = (field.accept ?? []).map((extension) => extension.toUpperCase()).join(", ");
  const size = field.maxSizeMb ? `up to ${field.maxSizeMb} MB` : "";
  return [kinds, size].filter(Boolean).join(", ") || "File upload";
}

function PreviewField({ field }: { field: FormField }) {
  const id = `preview-${field.key}`;
  const optional = field.required ? null : <span className="field__optional">Optional</span>;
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
        <textarea className="input input--area" disabled id={id} placeholder={field.placeholder} rows={3} />
        {field.wordLimit ? <p className="field__hint">Up to {field.wordLimit} words</p> : null}
      </div>
    );
  }

  if (field.type === "select") {
    return (
      <div className="field">
        {label}
        <select className="input" disabled id={id}>
          <option>Select…</option>
          {(field.options ?? []).map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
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
            <label className="choice" key={option}>
              <input disabled name={field.key} type="radio" />
              <span>{option}</span>
            </label>
          ))}
        </div>
      </fieldset>
    );
  }

  if (field.type === "checkbox") {
    return (
      <div className="field">
        <label className="choice">
          <input disabled type="checkbox" />
          <span>{field.label}</span>
        </label>
      </div>
    );
  }

  if (field.type === "score_list") {
    return (
      <fieldset className="field">
        <legend className="field__label">
          {field.label}
          {optional}
        </legend>
        <div className="field-row">
          {(field.options ?? []).map((option) => (
            <label className="field" key={option}>
              <span className="field__label">{option}</span>
              <input className="input" disabled placeholder="Score" type="text" />
            </label>
          ))}
        </div>
      </fieldset>
    );
  }

  if (field.type === "file") {
    return (
      <div className="field">
        <span className="field__label">
          {field.label}
          {optional}
        </span>
        <div className="rb-drop">
          <Icon name="upload" />
          <span>{fileHint(field)}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="field">
      {label}
      <input
        className="input"
        disabled
        id={id}
        placeholder={field.placeholder}
        type={field.type === "date" ? "date" : field.type === "number" ? "number" : "text"}
      />
      {field.helpText ? <p className="field__hint">{field.helpText}</p> : null}
    </div>
  );
}

export function RoundPreview({ dueAt, name, spec }: { dueAt: string | null; name: string; spec: FormSpec }) {
  const due = dueLabel(dueAt);

  return (
    <div className="card rb-preview__card">
      <h3>{name}</h3>
      {due ? <p className="field__hint">Due {due}</p> : null}

      {spec.steps.map((step) => (
        <div className="rb-preview__step" key={step.key}>
          {spec.steps.length > 1 ? <p className="k">{step.title}</p> : null}
          {step.subtitle ? <p className="field__hint">{step.subtitle}</p> : null}

          {step.sections.map((section, sectionIndex) => (
            <div className="rb-preview__section" key={`${step.key}-${sectionIndex}`}>
              {section.title ? <h4>{section.title}</h4> : null}
              {section.description ? <p className="field__hint">{section.description}</p> : null}
              {section.fields.length === 0 ? (
                <p className="field__hint">Nothing in this section yet.</p>
              ) : (
                section.fields.map((field) => <PreviewField field={field} key={field.key} />)
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
