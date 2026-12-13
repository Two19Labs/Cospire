"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// v9's "Tip: J and K move through the list." J goes to the next item, K to the
// previous; typing in a field is left alone. It navigates by the same links the
// list uses, so the inbox still works without JavaScript.
export function InboxShortcuts({ nextHref, previousHref }: { nextHref: string; previousHref: string }) {
  const router = useRouter();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (!(event.target instanceof HTMLElement) || event.target.isContentEditable || event.target.closest("input, textarea, select")) return;
      if (event.key === "j") {
        event.preventDefault();
        router.push(nextHref);
      } else if (event.key === "k") {
        event.preventDefault();
        router.push(previousHref);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [nextHref, previousHref, router]);

  return null;
}
