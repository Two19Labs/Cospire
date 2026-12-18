"use client";

import { useActionState } from "react";

import { CopyButton, SubmitButton } from "@/shared/ui";
import { useActionOutcome } from "@/shared/ui/action-toast";

import { createImportedTemplateAction, previewTemplateImportAction } from "../actions/template-import-actions";
import { initialTemplateImportState } from "../template-import-state";

export function TemplateImportScreen({ courses, prompt }: {
  courses: { id: number; title: string }[];
  prompt: string;
}) {
  const [state, preview] = useActionState(previewTemplateImportAction, initialTemplateImportState);
  const [createState, create] = useActionState(createImportedTemplateAction, initialTemplateImportState);
  const previewResult = state === initialTemplateImportState ? null : state;
  const createResult = createState === initialTemplateImportState ? null : createState;
  const { state: outcome, key } = useActionOutcome([previewResult, createResult]);
  const { pasted, problems, template } = outcome ?? initialTemplateImportState;

  return (
    <div className="stack">
      <details className="panel" key={key} open={!template}>
        <summary>Prepare and paste the template</summary>
        <div className="stack-form">
          <p>Paste this prompt into your AI model, attach the report document, then copy the complete JSON answer.</p>
          <textarea aria-label="The prompt to copy" className="input input--code" readOnly rows={10} value={prompt} />
          <div className="toolbar"><CopyButton label="Copy the prompt" text={prompt} /></div>
          <form action={preview} className="stack-form">
            <label className="field">
              <span className="field__label">The model’s JSON answer</span>
              <textarea className="input input--code" defaultValue={pasted} name="pasted" required rows={10} />
            </label>
            <SubmitButton pendingLabel="Reading…">Preview template</SubmitButton>
          </form>
        </div>
      </details>

      {problems.length ? (
        <section className="panel" role="alert">
          <h2>The template could not be used</h2>
          <ul className="form-error">{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>
        </section>
      ) : null}

      {template ? (
        <section className="panel stack">
          <h2>{template.name}</h2>
          <p className="muted">Readiness tags: {template.readinessTags.join(", ")}</p>
          <p className="muted">Overall levels: {template.overallLevels.join(", ")}</p>
          <div className="report-list">
            {template.components.map((component) => (
              <article className="report-list__item" key={component.title}>
                <div>
                  <strong>{component.title}</strong>
                  <p className="muted">{component.weightagePct}%{component.roundName ? " · " + component.roundName : ""}</p>
                  <p className="muted">{component.metricNames.length ? component.metricNames.join(", ") : "No sub-metrics"}</p>
                </div>
              </article>
            ))}
          </div>
          <form action={create} className="stack-form">
            <input name="pasted" type="hidden" value={pasted} />
            <label className="field">
              <span className="field__label">ARS process (optional)</span>
              <select defaultValue="" name="courseId">
                <option value="">Any process</option>
                {courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
              </select>
              <span className="field__hint">You can link components to rounds after creating the template.</span>
            </label>
            <SubmitButton pendingLabel="Creating…">Create template</SubmitButton>
          </form>
        </section>
      ) : null}
    </div>
  );
}
