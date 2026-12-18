"use client";

import { useEffect, useState } from "react";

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
