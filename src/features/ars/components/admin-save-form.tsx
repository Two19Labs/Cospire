"use client";

import { useActionState, useEffect, type ReactNode } from "react";

import type { ActionState } from "@/shared/ui/action-state";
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
  action, afterSave, children, className, messages = builderNotices,
}: Omit<SaveFormProps, "action" | "errors"> & {
  afterSave?: ReactNode;
  action: (state: BuilderState | null, formData: FormData) => Promise<BuilderState>;
}) {
  const [state, submit] = useActionState(action, null);
  const { key } = useActionOutcome([state]);
  const markClean = usePanelSaved();
  const notice = state?.notice;
  const message = notice && Object.hasOwn(messages, notice) ? messages[notice] : null;
  useEffect(() => {
    if (state?.notice && !state.error) markClean();
  }, [state, markClean]);

  return (
    <form action={submit} className={className}>
      {state?.error ? <p className="notice notice--error" role="alert">{state.detail ?? roundErrors["invalid-request"]}</p> : null}
      {state?.notice && afterSave ? afterSave : children}
      <ActionToast key={key} message={message} />
    </form>
  );
}
