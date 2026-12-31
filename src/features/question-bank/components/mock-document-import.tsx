"use client";

import Link from "next/link";
import { useState } from "react";

import { ImportFlow, type ImportFlowAdapter } from "@/features/import-flow/import-flow";
import { Button, CopyButton } from "@/shared/ui";

import { previewMockDocumentAction, saveMockDocumentAction } from "../actions/mock-document-actions";
import { mockDocumentTemplate } from "../mock-document";
import { initialMockDocumentState, type MockPreview } from "../mock-document-state";
import { questionTypeLabels } from "../question-input";
import { PreviewLink } from "./mock-editor-actions";

// A mock written as a document that quotes question IDs, built in the import
// popup (M2). **Nothing here calls a model.** A question ID has to match
// exactly, so there is nothing to interpret and a model would only add the
// chance of a mistyped ID. "Read" is the document check against the bank, and
// each ID that does not resolve is a flag, fixed by editing the document.
//
// Nothing is saved until the draft mock is approved, which re-reads the
// document on the server rather than trusting what the browser sends back.

type Checked = { pasted: string; preview: MockPreview | null; problems: string[] };

function documentForm(pasted: string) {
  const form = new FormData();
  form.set("pasted", pasted);
  return form;
}

async function check(pasted: string): Promise<Checked> {
  const state = await previewMockDocumentAction(initialMockDocumentState, documentForm(pasted));
  return { pasted, preview: state.preview, problems: state.problems };
}

function Summary({ preview }: { preview: MockPreview }) {
  return (
    <>
      <h4>{preview.title}</h4>
      <p className="muted">
        {preview.durationMinutes} minutes · {preview.timingMode === "sectional" ? "sectional timers" : "overall timer only"} · {preview.maxAttempts}{" "}
        {preview.maxAttempts === 1 ? "attempt" : "attempts"} ·{" "}
        {preview.negativeMarking === 0 ? "no negative marking" : `−${preview.negativeMarking} on ${preview.negativeMarkingTypes.join(", ")}`} ·{" "}
        {preview.allowMobile ? "phones allowed" : "desktop only"} · {preview.proctoringEnabled ? "proctored" : "not proctored"}
        {preview.proctoringStated ? "" : " (the document did not say, so it is on)"}
      </p>
      <p>{preview.questionCount} questions including DI sub-questions.</p>
      {preview.sections.map((section) => (
        <div key={section.title}>
          <h5 className="field__label">
            {section.title}
            {section.durationMinutes === null ? " · no sectional limit" : ` · ${section.durationMinutes} min`} · {section.questions.length}{" "}
            {section.questions.length === 1 ? "entry" : "entries"}
          </h5>
          <ul className="report-list">
            {section.questions.map((question) => (
              <li className="report-list__item" key={question.id}>
                <p>
                  <strong>{question.label}</strong>{" "}
                  <span className="muted">
                    {questionTypeLabels[question.type]} · {question.sectionName}
                    {question.type === "di_stimulus"
                      ? ` · DI set, ${question.childCount} ${question.childCount === 1 ? "sub-question" : "sub-questions"} come with it`
                      : ` · ${question.marks} mark${Number(question.marks) === 1 ? "" : "s"}`}
                  </span>{" "}
                  {question.excerpt}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

// Every problem the check found, and the document to correct them in.
function FixDocument({ data, onChange }: { data: Checked; onChange: (data: Checked) => void }) {
  const [text, setText] = useState(data.pasted);
  const [pending, setPending] = useState(false);
  return (
    <form
      className="stack-form"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        try {
          onChange(await check(text));
        } finally {
          setPending(false);
        }
      }}
    >
      <ul>{data.problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>
      <label className="field">
        <span className="field__label">The mock document</span>
        <textarea className="input input--area input--code" onChange={(event) => setText(event.target.value)} rows={12} value={text} />
      </label>
      <div className="form-actions">
        <Button disabled={pending || !text.trim()} type="submit">{pending ? "Checking…" : "Check again"}</Button>
      </div>
    </form>
  );
}

export function MockDocumentImport({ current }: { current: string | string[] | undefined }) {
  const adapter: ImportFlowAdapter<string, null, Checked, Checked, string, number> = {
    choose: ({ source, onChange }) => (
      <div className="stack-form">
        <p className="muted">
          Question IDs come from the bank: every question shows one, such as <code>Q00042</code>. Write the mock in this shape and paste it below. Sections with
          no minutes share one overall timer; give every section its minutes, adding up to the duration, for a timer per section. A DI set&apos;s own ID brings
          its passage and every sub-question.
        </p>
        <div>
          <CopyButton label="Copy the template" text={mockDocumentTemplate} />
        </div>
        <label className="field">
          <span className="field__label">The mock document</span>
          <textarea className="input input--area input--code" onChange={(event) => onChange(event.target.value.trim() ? event.target.value : undefined)} rows={14} value={source ?? ""} />
        </label>
      </div>
    ),
    reader: {
      prepare: () => ({ ok: true, value: [{ id: "document", label: "Mock document", input: null }] }),
      read: async (pasted, _part, report) => {
        report("Checking question IDs and timing…");
        return { ok: true, value: await check(pasted) };
      },
      finish: (_pasted, [checked]) => ({ ok: true, value: checked }),
    },
    correction: {
      flags: (data) => (data.preview === null ? [{ id: data.problems.join("|"), reason: data.problems[0] ?? "The document could not be checked.", value: data.problems[0] ?? "" }] : []),
      render: ({ data, onChange }) => <FixDocument data={data} onChange={onChange} />,
    },
    review: { render: ({ data }) => (data.preview ? <Summary preview={data.preview} /> : null) },
    approval: {
      mode: "draft",
      approve: async ({ pasted }) => {
        const result = await saveMockDocumentAction(documentForm(pasted));
        return "mockId" in result ? { ok: true, value: result.mockId } : { ok: false, error: result.problems.join(" ") };
      },
      summary: () => <p>Mock saved as a draft no student can see.</p>,
    },
    preview: (id) => (
      <div className="form-actions">
        <PreviewLink id={id} />
        <Link className="button button--secondary" href={`/admin/mocks/${id}`}>
          Open the mock to publish it
        </Link>
      </div>
    ),
  };

  return <ImportFlow adapter={adapter} current={current} name="mock-ids" title="Build a mock from question IDs" />;
}
