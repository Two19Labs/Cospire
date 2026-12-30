"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { recordProctorEvent } from "../actions/proctor-actions";
import { proctorWarning, type ProctorEventType } from "../proctor";
import styles from "./exam.module.css";

// Warn and log, never submit (operating manual §13.1). A Windows notification
// stealing focus must not end a real student's exam, so nothing here does more
// than record the event and tell the student it was recorded.
//
// Only rendered for a proctored attempt on a mock with proctoring on. A phone
// attempt is unproctored for good, and gets none of this (Annexure B excludes
// proctoring on phones).
export function ProctorWatch({ attemptId }: { attemptId: number }) {
  // `count` is null until the server answers, and stays null if it could not
  // record the event, so "was recorded" is only said when it was.
  const [popup, setPopup] = useState<{ at: number; count: number | null; saving: boolean; type: ProctorEventType } | null>(null);
  const [fullscreen, setFullscreen] = useState(true);
  const last = useRef<Record<string, number>>({});

  const record = useCallback(
    (type: ProctorEventType) => {
      // One of each kind per few seconds: a tab switch also blurs the window,
      // and a burst of identical rows helps nobody reading the record.
      const now = Date.now();
      if (now - (last.current[type] ?? 0) < 5000) return;
      last.current[type] = now;
      // Up at once: the save waits its turn behind any answer being saved.
      setPopup({ at: now, count: null, saving: true, type });
      const done = (count: number | null) => setPopup((open) => (open?.at === now ? { ...open, count, saving: false } : open));
      void recordProctorEvent(attemptId, type).then(done, () => done(null));
    },
    [attemptId],
  );

  useEffect(() => {
    setFullscreen(Boolean(document.fullscreenElement));
    const onFullscreen = () => {
      const inside = Boolean(document.fullscreenElement);
      setFullscreen(inside);
      if (!inside) record("fullscreen_exit");
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") record("tab_hidden");
    };
    const onBlur = () => {
      // A hidden tab also blurs; count it once, as the tab switch.
      if (document.visibilityState === "visible") record("window_blur");
    };
    const onCopy = () => record("copy");
    const onPaste = () => record("paste");

    document.addEventListener("fullscreenchange", onFullscreen);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    document.addEventListener("copy", onCopy);
    document.addEventListener("paste", onPaste);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreen);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("paste", onPaste);
    };
  }, [record]);

  // A popup rather than a banner (owner, 2026-10-19), so it is seen on coming
  // back. Closing it is the only thing it asks; the test carries on regardless.
  const dismiss = () => {
    setPopup(null);
    if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => undefined);
  };

  return (
    <div role="status">
      {popup ? (
        <div aria-labelledby="proctor-title" aria-modal="true" className={styles.overlay} role="alertdialog">
          <section className={styles.card}>
            <span className={styles.eyebrow}>Proctored test</span>
            <h2 id="proctor-title">{proctorWarning(popup.type, popup.count)}</h2>
            <p className="muted">
              {popup.saving ? "" : popup.count === null ? "This could not be recorded. " : "This was recorded for your mentor and admin. "}
              Your test has not been ended.
            </p>
            <div className="toolbar">
              <button autoFocus className="button button--primary" onClick={dismiss} type="button">
                Return to test
              </button>
            </div>
          </section>
        </div>
      ) : null}
      {fullscreen ? null : (
        <p className="notice">
          This test is proctored and should be taken in full screen.{" "}
          <button
            className="button button--secondary button--compact"
            onClick={() => void document.documentElement.requestFullscreen?.().catch(() => undefined)}
            type="button"
          >
            Enter full screen
          </button>
        </p>
      )}
    </div>
  );
}
