"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export interface ToastProps {
  // The messages this screen can show, keyed by the code in the URL:
  //   { moved: "Moved. You will find it in the other section." }
  // Pass success messages only; keep errors as a banner so they stay on screen.
  messages: Record<string, string>;
  // The query parameter that carries the code; default `notice`.
  param?: string;
}

const visibleMs = 2600;

// v9's toast: a navy pill at the bottom of the screen for 2.6 seconds, in place
// of the green banner. A Server Action redirects to `?notice=<code>` as before;
// this reads the code, shows its message, and removes the parameter from the
// URL so a reload does not show it again.
//
// Without JavaScript the message is in the page and simply stays.
export function Toast({ messages, param = "notice" }: ToastProps) {
  const code = useSearchParams().get(param);
  const text = code && Object.hasOwn(messages, code) ? messages[code] : null;
  const [shown, setShown] = useState<string | null>(text);
  const [seen, setSeen] = useState(text);
  if (text !== seen) {
    setSeen(text);
    if (text) setShown(text);
  }

  useEffect(() => {
    if (!text) return;
    const url = new URL(window.location.href);
    url.searchParams.delete(param);
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, [param, text]);

  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(null), visibleMs);
    return () => clearTimeout(timer);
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
