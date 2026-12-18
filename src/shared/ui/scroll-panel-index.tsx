"use client";

import { useState, type MouseEvent } from "react";

import { indexStatusClass, type ScrollPanelIndexEntry } from "./scroll-panel-status";

// What a screen reader hears for each status: words, not the code.
const statusWords = { error: "has a problem", ok: "ready", warn: "needs a look" } as const;

// The narrow left column of a ScrollPanel. Each entry is an `<a href="#id">`
// anchor, so it scrolls to its element without JavaScript; with JavaScript the
// click is intercepted and the panel's own list (never the page) is scrolled,
// and the clicked entry is marked aria-current.
export function ScrollPanelIndex({ entries, label }: { entries: ScrollPanelIndexEntry[]; label: string }) {
  const [active, setActive] = useState<string | null>(null);

  function scrollTo(event: MouseEvent<HTMLAnchorElement>, id: string) {
    event.preventDefault();
    setActive(id);
    const list = event.currentTarget.closest(".scroll-panel")?.querySelector<HTMLElement>(".scroll-panel__list");
    const target = id ? list?.querySelector<HTMLElement>(`#${CSS.escape(id)}`) : null;
    if (target && list) {
      const listRect = list.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      list.scrollTop += targetRect.top - listRect.top;
    }
    if (target) {
      if (target.tabIndex < 0 && !target.hasAttribute("tabindex")) target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
  }

  return (
    <nav aria-label={`${label} outline`} className="scroll-panel__index">
      {entries.map((entry) => {
        const statusClass = indexStatusClass(entry.status);
        return (
          <a
            aria-current={active === entry.id ? "true" : undefined}
            className="scroll-panel__entry"
            href={`#${entry.id}`}
            key={entry.id}
            onClick={(event) => scrollTo(event, entry.id)}
          >
            {statusClass ? <span aria-hidden="true" className={`scroll-panel__dot ${statusClass}`} /> : null}
            <span>
              {entry.label}
              {entry.status ? <span className="visually-hidden"> ({statusWords[entry.status]})</span> : null}
            </span>
          </a>
        );
      })}
    </nav>
  );
}
