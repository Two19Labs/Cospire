import Link from "next/link";

import type { MockState } from "../attempt-state";
import styles from "./mock-actions.module.css";
import { RequestAttempt } from "./request-attempt";

// The buttons of one mock's row. `startHref` is the instructions page, for
// Start and Retake alike; `courseId` is the programme the attempts count in.
export function MockActions({ courseId, mockId, startHref, state, title }: {
  courseId: number | null;
  mockId: number;
  startHref: string;
  state: MockState;
  title: string;
}) {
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
            <RequestAttempt compact courseId={courseId} mockId={mockId} request={state.request} title={title} />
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
