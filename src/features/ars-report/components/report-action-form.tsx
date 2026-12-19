"use client";

import { createContext, useActionState, useContext, useEffect, type ReactNode } from "react";

import { ActionToast, useActionOutcome, useSaveAction } from "@/shared/ui/action-toast";

import { errorTextFor } from "@/shared/ui/action-state";
import { usePanelSaved } from "@/shared/ui/panel-frame";

import { createReportAction, releaseReportAction, saveReportComponentAction } from "../actions/report-actions";

const editActions = { release: releaseReportAction, save: saveReportComponentAction };
const messages = { saved: "Part saved" };
const errors = {
  "invalid-request": "Choose a report template to continue.",
  "run-unavailable": "This journey is no longer available for a report.",
  "create-failed": "That readiness report could not be started. Please try again.",
  "invalid-component": "Give a score from 0 to 10 and choose a readiness level.",
  "release-failed": "The report could not be released. Please try again.",
  "save-failed": "That part could not be saved. Please try again.",
};

const CreateAction = createContext<((data: FormData) => void) | null>(null);

export function CreateReportScope({ children }: { children: ReactNode }) {
  const [action, outcome] = useSaveAction(createReportAction, { errors, messages });
  return (
    <CreateAction.Provider value={action}>
      {outcome.error}
      {children}
    </CreateAction.Provider>
  );
}

export function CreateReportForm({ children }: { children: ReactNode }) {
  const action = useContext(CreateAction);
  if (!action) throw new Error("CreateReportForm requires CreateReportScope.");
  return <form action={action}>{children}</form>;
}

export function ReportActionForm({ children, operation }: {
  children: (value: (name: string, fallback?: string | number | null) => string | number) => ReactNode;
  operation: keyof typeof editActions;
}) {
  const [state, action] = useActionState(editActions[operation], null);
  const outcome = useActionOutcome([state]);
  const markClean = usePanelSaved();
  useEffect(() => {
    if (state?.notice) markClean();
  }, [markClean, state]);

  const message = errorTextFor(state?.error, errors);
  return (
    <form action={action} className="stack-form" key={outcome.key}>
      {message ? <p className="notice notice--error" role="alert">{message}</p> : null}
      {children((name, fallback) => state?.values?.[name] ?? fallback ?? "")}
      <ActionToast key={outcome.key} message={state?.notice === "saved" ? messages.saved : null} />
    </form>
  );
}
