"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { tabHref } from "@/shared/ui";

// The URL key the step bar (the shared Tabs) keeps the current step in.
const stepParam = "step";

function showStep(key: string) {
  // The step bar follows the URL, so this is all it takes and no request is made.
  window.history.replaceState(null, "", tabHref(window.location.pathname, window.location.search, key, stepParam));
}

// Back and Next at the foot of a step (v9 `data-act="mk:N"`). A real link, so
// with scripting off it still lands on the step; with it, no request is made.
export function StepLink({ children, className, to }: { children: ReactNode; className: string; to: string }) {
  const pathname = usePathname();
  const search = useSearchParams();
  return (
    <a
      className={className}
      href={tabHref(pathname, search.toString(), to, stepParam)}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
        event.preventDefault();
        showStep(to);
        document.getElementById("mock-wiz")?.scrollIntoView({ block: "start" });
      }}
    >
      {children}
    </a>
  );
}

// The builder's fields sit in four panes and only one is visible. The browser
// refuses to submit when a field it cannot show is invalid, and says nothing, so
// a blank title with another step open looked like a dead Save button. When that
// happens, open the step the field is in and let the browser point at it.
export function RevealInvalid() {
  useEffect(() => {
    let busy = false;
    function onInvalid(event: Event) {
      const field = event.target;
      if (busy || !(field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement)) return;
      const step = field.closest<HTMLElement>("[data-step]")?.dataset.step;
      if (!step || !field.closest('[role="tabpanel"][hidden]')) return;
      // Every invalid field fires; the first one decides the step.
      busy = true;
      showStep(step);
      window.setTimeout(() => {
        busy = false;
        field.reportValidity();
      }, 80);
    }
    // `invalid` does not bubble, so it is caught on the way down.
    document.addEventListener("invalid", onInvalid, true);
    return () => document.removeEventListener("invalid", onInvalid, true);
  }, []);
  return null;
}
