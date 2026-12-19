"use client";

import { useActionState, useEffect, useState, type ReactNode } from "react";

import { errorTextFor, messageFor, type ActionState } from "./action-state";
import { usePanelSaved } from "./panel-frame";

const visibleMs = 2600;

// The success toast for a Server Action that returned its outcome in place.
// Same pill and check as the shared Toast, keyed by the screen so a new state
// object remounts it even when the same success text repeats.
export function ActionToast({ message }: { message: string | null }) {
  const [shown, setShown] = useState<string | null>(message);
  const [seen, setSeen] = useState(message);
  if (message !== seen) {
    setSeen(message);
    setShown(message);
  }

  useEffect(() => {
    if (!shown) return;
    const timer = window.setTimeout(() => setShown(null), visibleMs);
    return () => window.clearTimeout(timer);
  }, [shown]);

  if (!shown) return null;
  return (
    <div className="toast" role="status">
      <svg aria-hidden="true" className="icon" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24">
        <path d="m5 12 5 5 9-10" />
      </svg>
      {shown}
    </div>
  );
}

// Tracks the newest state object among a screen's useActionState hooks, and
// hands back a key that changes with it so ActionToast shows the message again.
export function useActionOutcome<T>(states: readonly (T | null)[]): { state: T | null; key: number } {
  const [seen, setSeen] = useState<readonly (T | null)[]>(() => [...states]);
  const [outcome, setOutcome] = useState<{ state: T | null; key: number }>(() => ({
    state:
      states.find((state) => {
        if (state === null || typeof state !== "object") return false;
        const outcome = state as { error?: unknown; notice?: unknown };
        return Boolean(outcome.error || outcome.notice);
      }) ??
      states.find((state) => state !== null) ??
      null,
    key: 0,
  }));

  const changed = states.findIndex((state, index) => state !== seen[index]);
  if (changed !== -1) {
    const next = states[changed] ?? null;
    setSeen([...states]);
    if (next !== null) setOutcome((current) => ({ state: next, key: current.key + 1 }));
  }
  return outcome;
}

// A same-screen save in one hook. It wraps useActionState, then turns the
// `ActionState` the action returns into the toast and banner the screen shows.
//
// Same-screen saves return `ActionState` (a notice or error code) and call
// `revalidatePath`; only screen changes redirect. A long job -- more than about
// two seconds -- shows its own progress instead (D7); this hook is for the
// quick in-place saves. Pass the screen's own `messages` and `errors` tables,
// keyed by the codes the action returns; an unknown error code falls back to a
// generic "Something went wrong. Try again.".
export function useSaveAction(
  action: (state: ActionState | null, formData: FormData) => Promise<ActionState>,
  { errors, messages }: { errors: Record<string, string>; messages: Record<string, string> },
): [(formData: FormData) => void, { toast: ReactNode; error: ReactNode; pending: boolean }] {
  const markClean = usePanelSaved();
  const [state, formAction, pending] = useActionState(action, null);
  const [seen, setSeen] = useState<ActionState | null>(state);
  const [toastKey, setToastKey] = useState(0);
  if (state !== seen) {
    setSeen(state);
    setToastKey((key) => key + 1);
  }

  // A successful save means the panel's fields now match the server, so its
  // unsaved-changes flag can come down; a refusal leaves them unsaved, so the
  // flag stays. Outside a panel `markClean` is a no-op.
  useEffect(() => {
    if (state?.notice && !state.error) markClean();
  }, [state, markClean]);

  const toastMessage = messageFor(state?.notice, messages);
  const errorMessage = errorTextFor(state?.error, errors);
  return [
    formAction,
    {
      toast: <ActionToast key={toastKey} message={toastMessage} />,
      error: errorMessage ? <p className="notice notice--error" role="alert">{errorMessage}</p> : null,
      pending,
    },
  ];
}
