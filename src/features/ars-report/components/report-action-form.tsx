"use client";

import type { ReactNode } from "react";

import { useSaveAction } from "@/shared/ui/action-toast";

import { createReportAction, releaseReportAction, saveReportComponentAction } from "../actions/report-actions";

const actions = { create: createReportAction, release: releaseReportAction, save: saveReportComponentAction };
const errors = {
  "invalid-request": "Choose a report template to continue.",
  "run-unavailable": "This journey is no longer available for a report.",
  "create-failed": "That readiness report could not be started. Please try again.",
  "invalid-component": "Give a score from 0 to 10 and choose a readiness level.",
  "release-failed": "The report could not be released. Please try again.",
  "save-failed": "That part could not be saved. Please try again.",
};

export function ReportActionForm({ children, className, id, operation }: {
  children: ReactNode;
  className?: string;
  id?: string;
  operation: keyof typeof actions;
}) {
  const [action, outcome] = useSaveAction(actions[operation], { errors, messages: { saved: "Part saved" } });
  return (
    <form action={action} className={className} id={id}>
      {children}
      {outcome.error}
      {outcome.toast}
    </form>
  );
}
