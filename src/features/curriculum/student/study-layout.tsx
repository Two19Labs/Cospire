"use client";

// The few client pieces of the subject study screen. Each one flips a data
// attribute that the module CSS reads; the outline and the lesson stay server
// rendered, and neither is ever remounted, so a playing video is not disturbed.

import { useLinkStatus } from "next/link";
import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";

import styles from "./subject-player.module.css";

const layoutId = "study-layout";
const storageKey = "cospire.study.outline";

function savedHidden() {
  try {
    return localStorage.getItem(storageKey) === "hidden";
  } catch {
    return false;
  }
}

// Sets the saved choice while the HTML is still being parsed, so a reload does
// not paint the outline and then collapse it.
const beforePaint = `try{if(localStorage.getItem("${storageKey}")==="hidden")document.currentScript.parentElement.dataset.outline="hidden"}catch(e){}`;

export function StudyLayout({ children }: { children: ReactNode }) {
  // The same choice after a client-side navigation, where the script above does
  // not run. React does not manage `data-outline`, so re-renders keep it.
  useLayoutEffect(() => {
    const layout = document.getElementById(layoutId);
    if (layout && savedHidden()) layout.dataset.outline = "hidden";
  }, []);

  return (
    <div className={styles.layout} id={layoutId} suppressHydrationWarning>
      <script
        dangerouslySetInnerHTML={{ __html: beforePaint }}
        suppressHydrationWarning
        type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      />
      {children}
    </div>
  );
}

function toggleOutline() {
  const layout = document.getElementById(layoutId);
  if (!layout) return;
  const hide = layout.dataset.outline !== "hidden";
  layout.dataset.outline = hide ? "hidden" : "shown";
  try {
    localStorage.setItem(storageKey, layout.dataset.outline);
  } catch {
    // The choice then lasts for this page only.
  }
}

// Both labels are drawn and CSS shows the one that applies, so the button needs
// no state that could disagree with the server's HTML.
export function OutlineToggle() {
  return (
    <button
      className={`button button--ghost ${styles.outlineToggle}`}
      onClick={toggleOutline}
      type="button"
    >
      <span className={styles.whenShown}>Hide outline</span>
      <span className={styles.whenHidden}>Show outline</span>
    </button>
  );
}

// On a phone the outline sits under the lesson, closed. It closes again when
// the chosen lesson arrives. Desktop ignores all of this (CSS).
export function LessonsDisclosure({
  children,
  label,
  selectedId,
}: {
  children: ReactNode;
  label: string;
  selectedId: number | null;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [selectedId]);

  return (
    <>
      <button
        aria-expanded={open}
        className={`button button--secondary ${styles.lessonsToggle}`}
        onClick={() => setOpen(!open)}
        type="button"
      >
        {label}
      </button>
      <div className={styles.sidebarCard} data-open={open || undefined}>
        {children}
      </div>
    </>
  );
}

// Put inside a <Link>: marks it the moment it is clicked, until the new item
// has arrived. CSS highlights the link and dims the lesson pane from this.
export function NavPending() {
  const { pending } = useLinkStatus();
  return pending ? (
    <span className="sr-only" data-nav-pending="" role="status">
      Loading lesson
    </span>
  ) : null;
}
