"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { Icon } from "@/features/auth/components/icon";
import { Button } from "@/shared/ui";

import { bulkCreateStudentsAction } from "../actions/bulk-create-students";
import { initialBulkCreateStudentsState } from "../actions/bulk-create-students-state";
import { bulkRowLimit } from "../bulk-students";

interface CourseOption {
  id: number;
  title: string;
}

function CourseSelect({ label, name, options }: { label: string; name: string; options: CourseOption[] }) {
  if (options.length === 0) return null;
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <select className="input" defaultValue="" name={name}>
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
  const [fileName, setFileName] = useState<string | null>(null);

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
          onChange={(event) => setFileName(event.currentTarget.files?.[0]?.name ?? null)}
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

      {state.created > 0 ? (
        <p className="setup-notice" role="status">
          {state.created} student{state.created === 1 ? "" : "s"} created and
          invited by email.{" "}
          <Link href="/admin/users">See them in the user list.</Link>
        </p>
      ) : null}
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

      <Button disabled={pending} type="submit">
        {pending ? "Checking and inviting…" : "Upload and invite"}
      </Button>
    </form>
  );
}
