"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useActionState, useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";

import { saveMockAccessAction } from "@/features/test-engine/actions/set-mock-access";
import type { MockAccessStudent } from "@/features/test-engine/queries/list-mock-access";
import { ActionToast, ScrollPanel, SubmitButton, useSaveAction, type ActionState } from "@/shared/ui";
import { usePanelSaved } from "@/shared/ui/panel-frame";

import { setMockStatusAction } from "../actions/mock-actions";
import { maxEditableMockSections, mockFormId as timingFormId } from "../mock-form";
import type { MockEditorValue } from "../queries/mock-builder";
import { SectionSlots } from "./section-slots";

import { mockErrors, mockNotices } from "../mock-messages";
import styles from "./mock-editor.module.css";

type SaveAction = (state: ActionState | null, formData: FormData) => Promise<ActionState>;

export function useMockReturn(notice: string | undefined, returnTo: "questions" | "viewer" | "page", questionId?: number) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const markClean = usePanelSaved();
  useEffect(() => {
    if (!notice) return;
    markClean();
    const next = new URLSearchParams();
    next.set("notice", notice);
    if (returnTo === "questions" || (returnTo === "viewer" && !pathname.endsWith("/preview"))) next.set("panel", "questions");
    if (questionId !== undefined) next.set("q", String(questionId));
    const href = `${pathname}?${next}`;
    if (search.toString() !== next.toString()) router.replace(href, { scroll: false });
  }, [markClean, notice, pathname, questionId, returnTo, router, search]);
}

export function MockSaveForm({ action, cancel, children, formId, label = "Save", returnToQuestions = false, onInput }: {
  action: SaveAction;
  cancel?: ReactNode;
  children?: ReactNode;
  formId?: string;
  label?: string;
  returnToQuestions?: boolean;
  onInput?: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const [state, formAction] = useActionState(action, null);
  useMockReturn(state?.error ? undefined : state?.notice, returnToQuestions ? "questions" : "page");
  const error = state?.error;
  return (
    <form action={formAction} className="stack-form" id={formId} onInput={onInput}>
      {error ? <p className="notice notice--error" role="alert">{mockErrors[error] ?? "The change could not be saved."}</p> : null}
      {state?.notice ? <p role="status">{mockNotices[state.notice]}</p> : null}
      {children}
      <div className="form-end">
        {cancel}
        <SubmitButton pendingLabel="Saving…">{label}</SubmitButton>
      </div>
    </form>
  );
}

export function MockStatusForm({ mockId, published, locked }: { mockId: number; published: boolean; locked: boolean }) {
  const [action, feedback] = useSaveAction(setMockStatusAction, { errors: mockErrors, messages: mockNotices });
  if (published && locked) return null;
  return (
    <form action={action}>
      <input name="mockId" type="hidden" value={mockId} />
      <input name="status" type="hidden" value={published ? "draft" : "published"} />
      {feedback.toast}
      {feedback.error}
      <SubmitButton pendingLabel={published ? "Returning to draft…" : "Publishing…"} variant={published ? "secondary" : "primary"}>
        {published ? "Return to draft" : "Publish"}
      </SubmitButton>
    </form>
  );
}

export function PreviewLink({ id }: { id: number }) {
  const href = `/admin/mocks/${id}/preview`;
  return (
    <a className="button button--ghost" href={href} target="_blank" rel="noopener"
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        const opened = window.open("about:blank", "_blank", "popup");
        if (!opened) return;
        opened.opener = null;
        opened.location.replace(href);
        event.preventDefault();
      }}>
      Preview as student
    </a>
  );
}

function finiteMinutes(value: FormDataEntryValue | null): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function MockTimingFields({ action, value }: { action: SaveAction; value: MockEditorValue }) {
  const [total, setTotal] = useState(value.sections.reduce((sum, section) => sum + (section.durationMinutes ?? 0), 0));
  const [duration, setDuration] = useState(value.durationMinutes);
  const sectional = value.sections.some((section) => section.durationMinutes !== null);

  const slots = Array.from({ length: maxEditableMockSections }, (_, index) => ({
    title: value.sections[index]?.title ?? "",
    minutes: value.sections[index]?.durationMinutes ?? null,
    marks: value.sections[index]?.marks ?? null,
    questions: value.sections[index]?.answerableCount ?? null,
    setCount: value.sections[index]?.setCount ?? 0,
  }));

  function updateTotal(event: FormEvent<HTMLFormElement>) {
    const form = new FormData(event.currentTarget);
    setDuration(finiteMinutes(form.get("durationMinutes")));
    setTotal(slots.reduce((sum, _, index) => (
      String(form.get(`sectionTitle_${index}`) ?? "").trim() ? sum + finiteMinutes(form.get(`sectionDuration_${index}`)) : sum
    ), 0));
  }

  return (
    <MockSaveForm action={action} formId={timingFormId} onInput={updateTotal}>
      <input name="sectionVersion" type="hidden" value={value.sections.map((section) => section.id).join(",")} />
      <div className={`mock-timing ${styles.timing}`}>
        <fieldset className="field">
          <legend className="field__label">Timer type</legend>
          <div className="mock-radios">
            <label className="mock-opt"><input defaultChecked={!sectional} name="timingMode" type="radio" value="overall" />One overall timer</label>
            <label className="mock-opt"><input defaultChecked={sectional} name="timingMode" type="radio" value="sectional" />A timer per section</label>
          </div>
        </fieldset>
        <label className="field"><span className="field__label">Total duration (minutes)</span><input className="input" defaultValue={duration} max={1440} min={1} name="durationMinutes" required type="number" /></label>
        <SectionSlots initial={value.sections.length} slots={slots} />
        <p aria-live="polite" className={`${styles.total} ${total === duration ? styles.totalOk : styles.totalWarn}`}>
          <strong>{total} of {duration} min</strong>
        </p>
      </div>
    </MockSaveForm>
  );
}

export function MockAccessForm({ mockId, students }: { mockId: number; students: MockAccessStudent[] }) {
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState<{ key: number; message: string | null }>({ key: 0, message: null });
  const handleSaved = useCallback((message: string) => {
    setToast((current) => ({ key: current.key + 1, message }));
  }, []);
  const matches = students.filter((student) => `${student.name} ${student.email}`.toLowerCase().includes(search.trim().toLowerCase()));
  if (students.length === 0) return <p className="panel-empty">There are no students in this organisation yet.</p>;

  return (
    <div className="stack-form">
      <ActionToast key={toast.key} message={toast.message} />
      <label className="field"><span className="field__label">Find a student</span><input className="input" onChange={(event) => setSearch(event.target.value)} type="search" value={search} /></label>
      <ScrollPanel height="min(52vh, 36rem)" label="Student access">
        {matches.length === 0 ? <p className="panel-empty">No students match.</p> : null}
        {matches.map((student) => (
          <MockAccessRow
            key={student.id}
            mockId={mockId}
            onSaved={handleSaved}
            student={student}
          />
        ))}
      </ScrollPanel>
    </div>
  );
}

function MockAccessRow({ mockId, onSaved, student }: {
  mockId: number;
  onSaved: (message: string) => void;
  student: MockAccessStudent;
}) {
  const [state, formAction] = useActionState(saveMockAccessAction.bind(null, mockId), null);
  useEffect(() => {
    if (state?.notice && !state.error) {
      onSaved(mockNotices[state.notice] ?? state.notice);
    }
  }, [onSaved, state]);

  return (
    <form action={formAction} className={styles.student}>
      <input name="studentId" type="hidden" value={student.id} />
      <input name="intent" type="hidden" value={student.granted ? "revoke" : "grant"} />
      <p><strong>{student.name}</strong><br /><span className="muted">{student.email}</span></p>
      {state?.error ? <p className="notice notice--error" role="alert">{mockErrors["access-failed"]}</p> : null}
      <SubmitButton compact pendingLabel={student.granted ? "Removing…" : "Granting…"} variant="secondary">
        {student.granted ? "Remove access" : "Grant access"}
      </SubmitButton>
    </form>
  );
}
