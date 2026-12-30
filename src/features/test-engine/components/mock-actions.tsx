import Link from "next/link";

import type { MockState } from "../attempt-state";
import styles from "./mock-actions.module.css";

// The buttons of one mock's row. `startHref` is the instructions page, for
// Start and Retake alike.
export function MockActions({ startHref, state, title }: { startHref: string; state: MockState; title: string }) {
  return (
    <div className={styles.actions}>
      {state.kind === "done" ? (
        <>
          <Link aria-label={`View analysis: ${title}`} className="button button--compact button--secondary" href={`/student/attempts/${state.latestId}`}>
            View analysis
          </Link>
          {state.canRetake ? (
            <Link aria-label={`Retake: ${title}`} className="button button--compact button--primary" href={startHref}>
              Retake
            </Link>
          ) : (
            <span className="muted small">No attempts left</span>
          )}
        </>
      ) : (
        <Link
          aria-label={`${state.kind === "resume" ? "Resume" : "Start"}: ${title}`}
          className="button button--compact button--primary"
          href={state.kind === "resume" ? `/student/attempts/${state.attemptId}` : startHref}
        >
          {state.kind === "resume" ? "Resume" : "Start"}
        </Link>
      )}
    </div>
  );
}
