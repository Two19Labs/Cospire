"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useActionState, useCallback, useEffect, useState, type ReactNode } from "react";

import { saveMockAccessAction } from "@/features/test-engine/actions/set-mock-access";
import type { MockAccessStudent } from "@/features/test-engine/queries/list-mock-access";
import { ActionToast, ScrollPanel, SubmitButton, useSaveAction, type ActionState } from "@/shared/ui";
import { usePanelSaved } from "@/shared/ui/panel-frame";

import { saveMockSettingsAction, setMockStatusAction } from "../actions/mock-actions";
import { mockSettingsFormId } from "../mock-form";
import type { MockEditorValue } from "../queries/mock-builder";
import { MockSettingsFields } from "./mock-settings-fields";

import { mockErrors, mockNotices } from "../mock-messages";
import styles from "./mock-editor.module.css";
import settingsStyles from "./mock-settings.module.css";

const settingsErrors = Object.fromEntries(Object.entries(mockErrors).map(([code, text]) => [code, code.startsWith("message-") ? text : `${text} Nothing was saved.`]));

// React empties a form once its action has run, refused or not, and its own
// `onReset` is off while it does, so what the admin typed is kept by a listener
// on the element itself.
function keepTyped(form: HTMLFormElement | null) {
  const stop = (event: Event) => event.preventDefault();
  form?.addEventListener("reset", stop);
  return () => form?.removeEventListener("reset", stop);
}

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
    if (returnTo === "questions" || returnTo === "viewer") next.set("panel", "questions");
    if (questionId !== undefined) next.set("q", String(questionId));
    const href = `${pathname}?${next}`;
    if (search.toString() !== next.toString()) router.replace(href, { scroll: false });
  }, [markClean, notice, pathname, questionId, returnTo, router, search]);
}

export function MockSaveForm({ action, cancel, children, formId, label = "Save", returnToQuestions = false }: {
  action: SaveAction;
  cancel?: ReactNode;
  children?: ReactNode;
  formId?: string;
  label?: string;
  returnToQuestions?: boolean;
}) {
  const [state, formAction] = useActionState(action, null);
  useMockReturn(state?.error ? undefined : state?.notice, returnToQuestions ? "questions" : "page");
  const error = state?.error;
  return (
    <form action={formAction} className="stack-form" id={formId} ref={keepTyped}>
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

// The settings as one form on the mock page. A successful save gives the
// sections new ids, so the fields are keyed on them and redraw from what was
// saved; a refused one keeps everything the admin typed.
export function MockSettingsForm({ locked, message, value }: { locked: boolean; message: string; value: MockEditorValue }) {
  const [action, feedback] = useSaveAction(saveMockSettingsAction.bind(null, value.id), { errors: settingsErrors, messages: mockNotices });
  const version = value.sections.map((section) => section.id).join(",");
  return (
    <form action={action} className="stack-form" id={mockSettingsFormId} ref={keepTyped}>
      <input name="sectionVersion" type="hidden" value={version} />
      {locked ? <input name="messageOnly" type="hidden" value="1" /> : null}
      <MockSettingsFields key={version} locked={locked} message={message} value={value} />
      {feedback.toast}
      {feedback.error}
      <div className={settingsStyles.save}>
        <SubmitButton pendingLabel="Saving…">{locked ? "Save message" : "Save"}</SubmitButton>
      </div>
    </form>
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
