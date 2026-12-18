"use client";

import { createContext, useContext, type ReactNode } from "react";

import { SubmitButton, useSaveAction } from "@/shared/ui";

import { setReportStatusAction } from "../actions";
import type { InboxRow } from "../queries";

const SaveReport = createContext<((formData: FormData) => void) | null>(null);

// A save can remove its report from the current filter. Keep the response
// mounted above the list so its confirmation survives the row's removal.
export function ReportStatusSaves({ children }: { children: ReactNode }) {
  const [action, { error, toast }] = useSaveAction(setReportStatusAction, {
    errors: { failed: "That could not be changed. Reload and try again." },
    messages: { open: "Reopened", resolved: "Marked resolved" },
  });

  return (
    <SaveReport.Provider value={action}>
      {error}
      {children}
      {toast}
    </SaveReport.Provider>
  );
}

export function ReportStatusForm({
  children,
  id,
  primary = false,
  status,
}: {
  children: ReactNode;
  id: number;
  primary?: boolean;
  status: InboxRow["status"];
}) {
  const action = useContext(SaveReport);
  if (!action) throw new Error("ReportStatusForm requires ReportStatusSaves");

  return (
    <form action={action}>
      <input name="id" type="hidden" value={id} />
      <input name="status" type="hidden" value={status} />
      <SubmitButton compact={!primary} pendingLabel="Saving…" variant={primary ? "primary" : "ghost"}>
        {children}
      </SubmitButton>
    </form>
  );
}
