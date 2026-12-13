"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { tabHref } from "./panel-href";

export interface TabDefinition {
  // The pane's server-rendered content. Every pane is rendered up front.
  content: ReactNode;
  // Appears in the URL as `?tab=<key>`.
  key: string;
  label: ReactNode;
}

export interface TabsProps {
  // Accessible name of the tab list ("Course sections").
  label: string;
  // The query key; default `tab`.
  param?: string;
  tabs: TabDefinition[];
  // The tab to show first: the page's `searchParams.tab` (or the tab a redirect
  // should land on). An unknown or missing key falls back to the first tab.
  initial?: string;
}

// v9's instant tabs. The server renders every pane; switching is client-side
// and does not touch the network. The URL follows with `history.replaceState`,
// so reload, back and share land on the same tab, and `?tab=` on a page load
// picks the first one shown.
//
// The tabs are real links to `?tab=<key>` so they also work without JavaScript.
export function Tabs({ initial, label, param = "tab", tabs }: TabsProps) {
  const pathname = usePathname();
  const search = useSearchParams();
  const base = useId();
  const refs = useRef<(HTMLAnchorElement | null)[]>([]);

  const valid = (key: string | undefined) => (tabs.some((tab) => tab.key === key) ? (key as string) : tabs[0].key);
  const [current, setCurrent] = useState(() => valid(initial));
  // The server asked for a different tab (a redirect landed here): follow it.
  const [seen, setSeen] = useState(initial);
  if (initial !== seen) {
    setSeen(initial);
    setCurrent(valid(initial));
  }

  // A link or redirect that changed `?tab=` (not our own replaceState, which
  // already set `current`) moves the tabs too.
  const inUrl = search.get(param);
  const [seenUrl, setSeenUrl] = useState(inUrl);
  if (inUrl !== seenUrl) {
    setSeenUrl(inUrl);
    if (inUrl !== null && tabs.some((tab) => tab.key === inUrl)) setCurrent(inUrl);
  }

  function select(key: string) {
    setCurrent(key);
    // Next keeps `useSearchParams` in step with `replaceState`, and no request is made.
    window.history.replaceState(null, "", tabHref(window.location.pathname, window.location.search, key, param));
  }

  function onKeyDown(event: KeyboardEvent, index: number) {
    const last = tabs.length - 1;
    const target =
      event.key === "ArrowRight" ? (index === last ? 0 : index + 1)
      : event.key === "ArrowLeft" ? (index === 0 ? last : index - 1)
      : event.key === "Home" ? 0
      : event.key === "End" ? last
      : null;
    if (target === null) return;
    event.preventDefault();
    select(tabs[target].key);
    refs.current[target]?.focus();
  }

  return (
    <div data-tabs="">
      <div aria-label={label} className="tabs tabs--instant" role="tablist">
        {tabs.map((tab, index) => {
          const selected = tab.key === current;
          return (
            <a
              aria-controls={`${base}-pane-${tab.key}`}
              aria-selected={selected}
              className={`tabs__link${selected ? " tabs__link--current" : ""}`}
              href={tabHref(pathname, search.toString(), tab.key, param)}
              id={`${base}-tab-${tab.key}`}
              key={tab.key}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
                event.preventDefault();
                select(tab.key);
              }}
              onKeyDown={(event) => onKeyDown(event, index)}
              ref={(element) => {
                refs.current[index] = element;
              }}
              role="tab"
              tabIndex={selected ? 0 : -1}
            >
              {tab.label}
            </a>
          );
        })}
      </div>
      {tabs.map((tab) => (
        <div
          aria-labelledby={`${base}-tab-${tab.key}`}
          hidden={tab.key !== current}
          id={`${base}-pane-${tab.key}`}
          key={tab.key}
          role="tabpanel"
        >
          {tab.content}
        </div>
      ))}
    </div>
  );
}
