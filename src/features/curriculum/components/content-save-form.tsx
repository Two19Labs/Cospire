"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { ActionState } from "@/shared/ui/action-state";
import { useSaveAction } from "@/shared/ui/action-toast";

type Message = string | { error: boolean; text: string };
export type ContentAction = (state: ActionState | null, formData: FormData) => Promise<ActionState>;

interface SaveOptions {
  action: ContentAction;
  errors?: Record<string, string>;
  messages: Record<string, Message>;
}

function useContentSave({ action, errors, messages }: SaveOptions) {
  const notices: Record<string, string> = {};
  const problems = { ...errors };
  for (const [code, message] of Object.entries(messages)) {
    if (typeof message === "string") notices[code] = message;
    else if (message.error) problems[code] = message.text;
    else notices[code] = message.text;
  }

  return useSaveAction(action, { errors: problems, messages: notices });
}

export function ContentSaveForm({
  children,
  className,
  ...options
}: SaveOptions & { children: ReactNode; className?: string }) {
  const [submit, { error, toast }] = useContentSave(options);

  return (
    <form action={submit} className={className}>
      {children}
      {error}
      {toast}
    </form>
  );
}

const SaveDispatch = createContext<((data: FormData) => void) | null>(null);

// Keep feedback mounted when revalidation changes which submit buttons are available.
export function ContentSaveGroup({ children, ...options }: SaveOptions & { children: ReactNode }) {
  const [submit, { error, toast }] = useContentSave(options);

  return (
    <SaveDispatch.Provider value={submit}>
      {error}
      {toast}
      {children}
    </SaveDispatch.Provider>
  );
}

export function GroupedContentSaveForm({ children, className }: { children: ReactNode; className?: string }) {
  const submit = useContext(SaveDispatch);
  if (!submit) throw new Error("GroupedContentSaveForm requires a ContentSaveGroup.");

  return <form action={submit} className={className}>{children}</form>;
}
