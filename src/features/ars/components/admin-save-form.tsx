"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";

import { Modal, PanelClose } from "@/shared/ui";
import { errorTextFor, messageFor, type ActionState } from "@/shared/ui/action-state";
import { ActionToast, useActionOutcome, useSaveAction } from "@/shared/ui/action-toast";
import { usePanelSaved } from "@/shared/ui/panel-frame";

import { builderNotices, roundErrors, roundNotices } from "../list-params";

type SaveAction = (state: ActionState | null, formData: FormData) => Promise<ActionState>;

interface SaveFormProps {
  action: SaveAction;
  children: ReactNode;
  className?: string;
  errors?: Record<string, string>;
  messages?: Record<string, string>;
}

export function AdminSaveForm({ action, children, className, errors = roundErrors, messages = roundNotices }: SaveFormProps) {
  const [submit, outcome] = useSaveAction(action, { errors, messages });
  return (
    <form action={submit} className={className}>
      {outcome.error}
      {children}
      {outcome.toast}
    </form>
  );
}

interface BuilderState extends ActionState {
  detail?: string;
}

// Form and schema validation can return a specific explanation for the
// field at fault, so preserve that text alongside the standard toast.
export function BuilderSaveForm({
  action, children, className, focusOnSuccess = false, messages = builderNotices,
}: Omit<SaveFormProps, "action" | "errors"> & {
  action: (state: BuilderState | null, formData: FormData) => Promise<BuilderState>;
  focusOnSuccess?: boolean;
}) {
  const [state, submit] = useActionState(action, null);
  const { key } = useActionOutcome([state]);
  const markClean = usePanelSaved();
  const form = useRef<HTMLFormElement>(null);
  const notice = state?.notice;
  const message = notice && Object.hasOwn(messages, notice) ? messages[notice] : null;
  useEffect(() => {
    if (!state?.notice || state.error) return;
    markClean();
    if (focusOnSuccess && document.activeElement === document.body) form.current?.focus();
  }, [focusOnSuccess, state, markClean]);

  return (
    <form action={submit} className={className} ref={form} tabIndex={focusOnSuccess ? -1 : undefined}>
      {state?.error ? <p className="notice notice--error" role="alert">{state.detail ?? roundErrors["invalid-request"]}</p> : null}
      {children}
      <ActionToast key={key} message={message} />
    </form>
  );
}

interface RemoveModalProps {
  action: (state: BuilderState | null, formData: FormData) => Promise<BuilderState>;
  children: ReactNode;
  current: string | undefined;
  drop: string[];
  errors?: Record<string, string>;
  messages?: Record<string, string>;
  name: string;
  title: string;
}

export function RemoveModal({ current, ...props }: RemoveModalProps) {
  if (current !== props.name) return null;
  return <RemoveModalContent {...props} current={current} />;
}

function RemoveModalContent({
  action, children, current, drop, errors = roundErrors, messages = roundNotices, name, title,
}: RemoveModalProps) {
  const [state, submit] = useActionState(action, null);
  const completion = useRef<HTMLDivElement>(null);
  const error = state?.detail ?? errorTextFor(state?.error, errors);
  const completed = messageFor(state?.notice, messages);

  useEffect(() => {
    if (completed) completion.current?.querySelector("a")?.focus();
  }, [completed]);

  return (
    <Modal current={current} drop={drop} name={name} title={completed ? "Removal complete" : title}>
      {completed ? (
        <div className="stack-form" ref={completion}>
          <p role="status">{completed}</p>
          <PanelClose>Done</PanelClose>
        </div>
      ) : (
        <form action={submit} className="stack-form">
          {error ? <p className="notice notice--error" role="alert">{error}</p> : null}
          {children}
        </form>
      )}
    </Modal>
  );
}
