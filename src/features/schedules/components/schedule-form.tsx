"use client";

import { useState } from "react";

import { Icon } from "@/features/auth/components/icon";
import { createBrowserSupabaseClient } from "@/shared/db/supabase/browser";
import { SubmitButton, useSaveAction } from "@/shared/ui";
import type { ActionState } from "@/shared/ui/action-state";

import { saveScheduleAction } from "../actions/save-schedule";
import { checkScheduleFile, isWhatItClaims, scheduleBucket, scheduleErrors, scheduleFileTypes, scheduleNotices, scheduleTextMaxLength, type CourseSchedule } from "../schedule";
import { ScheduleTable } from "./schedule-table";
import styles from "./schedule.module.css";

// The file goes from the browser straight to storage (operating manual §8);
// only its path is posted.
async function uploadThenSave(state: ActionState | null, formData: FormData): Promise<ActionState> {
  const file = formData.get("file");
  formData.delete("file");
  if (file instanceof File && file.size > 0) {
    const problem = checkScheduleFile(file);
    if (problem) return { error: problem };
    // A renamed file would save and then never open for a student.
    if (!isWhatItClaims(file.type, new Uint8Array(await file.slice(0, 1024).arrayBuffer()))) return { error: "schedule-file-kind" };
    const path = `org/${formData.get("orgId")}/course/${formData.get("courseId")}/${crypto.randomUUID()}.${scheduleFileTypes[file.type]}`;
    const { error } = await createBrowserSupabaseClient().storage.from(scheduleBucket).upload(path, file, { contentType: file.type });
    if (error) return { error: "schedule-upload" };
    formData.set("filePath", path);
    formData.set("fileName", file.name);
  }
  return saveScheduleAction(state, formData);
}

// Put up, change or remove one course's schedule: an admin on the course's
// Settings tab, a mentor on their Schedules page.
export function ScheduleForm({ courseId, orgId, schedule, title = "Schedule" }: {
  courseId: number;
  orgId: number;
  schedule: CourseSchedule | null;
  title?: string;
}) {
  const [submit, { error, pending, toast }] = useSaveAction(uploadThenSave, { errors: scheduleErrors, messages: scheduleNotices });
  const [text, setText] = useState(schedule?.tableText ?? "");
  // A new schedule from the server, so the boxes start again from it.
  const saved = `${schedule?.filePath ?? ""}\n${schedule?.tableText ?? ""}`;
  const [seen, setSeen] = useState(saved);
  if (saved !== seen) {
    setSeen(saved);
    setText(schedule?.tableText ?? "");
  }

  return (
    <section className={`card ${styles.card}`}>
      <h2 className="summary-card__title titled"><Icon name="cal" />{title}</h2>
      <p className="muted">Optional. Students on this course see it on their course page. It does not lock anything.</p>
      <form action={submit} className="stack-form stack-form--wide">
        <input name="courseId" type="hidden" value={courseId} />
        <input name="orgId" type="hidden" value={orgId} />
        <label className="field">
          <span className="field__label">Table</span>
          <textarea className="input input--area" maxLength={scheduleTextMaxLength} name="table" onChange={(event) => setText(event.target.value)} rows={5} value={text} />
          <span className="field__hint">Copy the cells from Excel or Google Sheets and paste them here. The first row becomes the headings.</span>
        </label>
        {text.trim() ? <ScheduleTable text={text} /> : null}
        {schedule?.filePath ? (
          <label className="mock-toggle" key={schedule.filePath}>
            <input defaultChecked name="keepFile" type="checkbox" />
            <span>
              Show the file <a href={`/schedules/${courseId}`} rel="noopener" target="_blank">{schedule.fileName}</a>
            </span>
          </label>
        ) : null}
        <label className="field">
          <span className="field__label">{schedule?.filePath ? "Replace the file" : "File"}</span>
          <input accept={Object.keys(scheduleFileTypes).join(",")} className="input" key={saved} name="file" type="file" />
          <span className="field__hint">PDF, PNG, JPEG or WebP, up to 10 MB.</span>
        </label>
        {error}
        <div className="toolbar">
          <SubmitButton pendingLabel="Saving…">Save schedule</SubmitButton>
        </div>
      </form>
      {schedule ? (
        <form action={submit}>
          <input name="courseId" type="hidden" value={courseId} />
          <input name="remove" type="hidden" value="yes" />
          <button className="button button--ghost" disabled={pending} type="submit">Remove schedule</button>
        </form>
      ) : null}
      {toast}
    </section>
  );
}
