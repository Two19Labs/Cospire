"use client";

import { useActionState, useEffect, useState, useTransition } from "react";

import { Icon } from "@/features/auth/components/icon";
import { ImportFlow, type ImportFlowAdapter, type ImportResult } from "@/features/import-flow/import-flow";
import { ActionToast, Button, PanelClose, SubmitButton, useActionOutcome, usePanelSaved } from "@/shared/ui";

import { bulkCreateStudentsAction, previewStudentSheetAction } from "../actions/bulk-create-students";
import { initialBulkCreateStudentsState } from "../actions/bulk-create-students-state";
import { bulkRowLimit, readStudentSheet, type SheetProblem, type SheetRow } from "../bulk-students";

interface CourseOption {
  id: number;
  title: string;
}

function CourseSelect({ label, name, options, value = "" }: { label: string; name: string; options: CourseOption[]; value?: string }) {
  if (options.length === 0) return null;
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <select className="input" defaultValue={value} name={name}>
        <option value="">None</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.title}
          </option>
        ))}
      </select>
    </label>
  );
}

export function BulkStudentsForm({
  processes,
  programmes,
}: {
  processes: CourseOption[];
  programmes: CourseOption[];
}) {
  const [state, action, pending] = useActionState(
    bulkCreateStudentsAction,
    initialBulkCreateStudentsState,
  );
  const { key } = useActionOutcome([state]);
  const [selectedFile, setSelectedFile] = useState<{ key: number; name: string | null } | null>(null);
  const fileName = selectedFile?.key === key ? selectedFile.name : null;
  const markClean = usePanelSaved();
  const message = state.created > 0
    ? `${state.created} student${state.created === 1 ? "" : "s"} created and invited by email.`
    : null;

  useEffect(() => {
    if (state.created > 0) markClean();
  }, [state, markClean]);

  return (
    <form action={action} className="stack-form stack-form--wide">
      <p className="muted">
        A first row naming the columns <strong>name</strong> and{" "}
        <strong>email</strong>, then one student per row, up to {bulkRowLimit}.
      </p>

      <label className="admin-drop">
        <span aria-hidden="true" className="admin-drop__icon">
          <Icon name="upload" />
        </span>
        <span className="admin-drop__text">
          <b>{fileName ?? "Drop the CSV here"}</b>
        </span>
        <input
          accept=".csv,text/csv"
          aria-label="Spreadsheet (CSV)"
          className="admin-drop__input"
          name="sheet"
          onChange={(event) => setSelectedFile({ key, name: event.currentTarget.files?.[0]?.name ?? null })}
          required
          type="file"
        />
      </label>

      <CourseSelect label="Course for everyone (optional)" name="programmeId" options={programmes} />
      <CourseSelect label="ARS process (optional)" name="processId" options={processes} />
      <p className="field__hint">
        Choose both for an End-to-End enrolment. Access is granted with the
        accounts: if it cannot be, nobody is created.
      </p>
      <p className="field__hint">
        Rows with problems are listed before anyone is created. Each student gets
        an email from noreply@cospire.in with a link to set their own password.
      </p>

      {message ? (
        <p className="setup-notice">
          {message} <PanelClose className="title-link">Return to Users</PanelClose>
        </p>
      ) : null}
      <ActionToast key={key} message={message} />
      {state.error ? (
        <p className="form-error" role="alert">
          {state.error}
        </p>
      ) : null}
      {state.problems.length > 0 ? (
        <div className="form-error" role="alert">
          <p>
            Nothing was created. Fix {state.problems.length === 1 ? "this row" : `these ${state.problems.length} rows`} and upload the sheet again:
          </p>
          <ul>
            {state.problems.map((problem) => (
              <li key={`${problem.row}-${problem.message}`}>
                Row {problem.row}: {problem.message}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {pending ? <p className="muted" role="status">Checking the CSV and inviting students. A large class can take a few minutes.</p> : null}
      <SubmitButton pendingLabel="Checking and inviting…">Upload and invite</SubmitButton>
    </form>
  );
}
type StudentImport = {
  file: File;
  rows: SheetRow[];
  problems: SheetProblem[];
  programmeId: string;
  processId: string;
};

function studentForm(data: Pick<StudentImport, "file" | "programmeId" | "processId">) {
  const form = new FormData();
  form.set("sheet", data.file);
  form.set("programmeId", data.programmeId);
  form.set("processId", data.processId);
  return form;
}

function StudentSheetCorrection({
  data, onChange,
}: {
  data: StudentImport;
  onChange: (data: StudentImport) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <form className="stack-form" onSubmit={(event) => {
      event.preventDefault();
      const file = new FormData(event.currentTarget).get("sheet");
      if (!(file instanceof File) || file.size === 0) return;
      startTransition(async () => {
        setError(null);
        try {
          const updated = await readStudentFile(file);
          if (updated.ok) onChange({ ...data, ...updated.value });
          else setError(updated.error);
        } catch {
          setError("The replacement file could not be checked.");
        }
      });
    }}>
      <label className="field">
        <span className="field__label">Correct the CSV and choose it again</span>
        <input accept=".csv,text/csv" disabled={pending} name="sheet" required type="file" />
      </label>
      {error ? <p role="alert">{error}</p> : null}
      <Button disabled={pending} type="submit">{pending ? "Checking…" : "Check corrected CSV"}</Button>
    </form>
  );
}

async function readStudentFile(file: File): Promise<ImportResult<Pick<StudentImport, "rows" | "problems">>> {
  const state = await previewStudentSheetAction(studentForm({ file, programmeId: "", processId: "" }));
  if (state.error) return { ok: false, error: state.error };
  const { rows } = readStudentSheet(await file.text());
  return { ok: true, value: { rows, problems: state.problems } };
}

export function BulkStudentsImport({ current, programmes, processes }: {
  current: string | undefined;
  programmes: CourseOption[];
  processes: CourseOption[];
}) {
  const adapter: ImportFlowAdapter<File, null, Pick<StudentImport, "rows" | "problems">, StudentImport, SheetProblem, number> = {
    choose: ({ source, onChange }) => (
      <label className="field">
        <span className="field__label">Spreadsheet (CSV)</span>
        <input accept=".csv,text/csv" onChange={(event) => onChange(event.target.files?.[0])} type="file" />
        <span className="field__hint">{source?.name ?? `Use name and email columns, up to ${bulkRowLimit} students.`}</span>
      </label>
    ),
    reader: {
      prepare: (file) => ({ ok: true, value: [{ id: "sheet", label: file.name, input: null }] }),
      read: (file, _part, report) => {
        report("Checking rows and existing accounts…");
        return readStudentFile(file);
      },
      finish: (file, [result]) => ({ ok: true, value: { ...result, file, programmeId: "", processId: "" } }),
    },
    correction: {
      flags: (data) => data.problems.map((value, index) => ({ id: String(index), reason: `Row ${value.row}. ${value.message}`, value })),
      render: ({ data, onChange }) => <StudentSheetCorrection data={data} onChange={onChange} />,
    },
    review: {
      render: ({ data }) => (
        <>
          <p>{data.rows.length} students will receive an email to set their password after approval.</p>
          <ol>{data.rows.map((row) => <li key={row.row}>{row.name} ({row.email})</li>)}</ol>
        </>
      ),
    },
    settings: {
      canContinue: () => true,
      render: ({ data, onChange }) => (
        <div className="stack-form" onChange={(event) => {
          const select = event.target;
          if (select instanceof HTMLSelectElement && (select.name === "programmeId" || select.name === "processId")) {
            onChange({ ...data, [select.name]: select.value });
          }
        }}>
          <CourseSelect label="Programme (optional)" name="programmeId" options={programmes} value={data.programmeId} />
          <CourseSelect label="ARS process (optional)" name="processId" options={processes} value={data.processId} />
        </div>
      ),
    },
    approval: {
      mode: "direct",
      approve: async (data) => {
        const state = await bulkCreateStudentsAction(initialBulkCreateStudentsState, studentForm(data));
        const error = state.error ?? state.problems.map((problem) => `Row ${problem.row}. ${problem.message}`).join(" ");
        return error ? { ok: false, error } : { ok: true, value: state.created };
      },
      summary: (count) => <p>{count} students created and invited by email.</p>,
    },
  };
  if (programmes.length === 0 && processes.length === 0) delete adapter.settings;
  return <ImportFlow adapter={adapter} current={current} name="bulk" title="Add a class from CSV" />;
}

