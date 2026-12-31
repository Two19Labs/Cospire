import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { startAttemptAction } from "@/features/test-engine/actions/attempt-actions";
import { mockState } from "@/features/test-engine/attempt-state";
import { RequestAttempt } from "@/features/test-engine/components/request-attempt";
import { TouchFlag } from "@/features/test-engine/components/touch-flag";
import { getTopicTestCard } from "@/features/test-engine/queries/student-mocks";
import { SubmitButton } from "@/shared/ui";

import type { SubjectItem } from "../queries/student-programmes";

import { WatchClassLink } from "./class-materials";
import type { ClassItem } from "./subject-class";
import styles from "./subject-player.module.css";

const startErrors: Record<string, string> = {
  choose: "This test is in more than one of your courses. Open it from the course you are studying.",
  empty: "This test has no questions yet. Check back later.",
  failed: "The test could not be started. Try again.",
  limit: "You have used every attempt this test allows.",
  opens: "This test has not opened yet.",
  phone: "This test cannot be taken on a phone. Open it on a laptop or desktop.",
};

// Seam for a test item in the subject study screen's right pane. A module
// topic test opens inline here: the card carries its question count, Start
// test (or Retake / Continue) which posts to the existing start action in the
// same tab, and a View result link for the latest submitted attempt. Both
// carry a validated return path back to this exact subject item. Legacy
// non-topic test items keep the link into the mock's own instructions page.
export async function TestItemPane({
  courseId,
  done,
  item,
  recording,
  subjectId,
  testError,
}: {
  courseId: number;
  done: boolean;
  item: SubjectItem;
  recording: ClassItem | null;
  subjectId: number;
  testError?: string;
}) {
  const header = (label: string) => (
    <header className={styles.itemHead}>
      <div>
        <p className={styles.itemMeta}>
          <Icon name="test" />
          {label}
        </p>
        <h2 className={styles.paneTitle}>{item.title}</h2>
      </div>
      <div className={styles.itemActions}>
        <WatchClassLink
          courseId={courseId}
          recording={recording}
          subjectId={subjectId}
        />
        {done ? (
          <span className="pill moss">
            <Icon name="check" /> Done
          </span>
        ) : null}
      </div>
    </header>
  );

  if (item.refId === null) {
    return (
      <article className={styles.itemCard}>
        {header("Test")}
        <p className="muted">This test is not available yet.</p>
      </article>
    );
  }

  const card = await getTopicTestCard(item.refId, courseId);
  if (!card || !card.isTopicTest) {
    return (
      <article className={styles.itemCard}>
        {header("Test")}
        <div className={styles.testCard}>
          <span aria-hidden="true" className="typ">
            <Icon name="test" />
          </span>
          <div className={styles.testBody}>
            <h3>Topic test</h3>
            <p className="muted">Open the test to read its instructions and begin.</p>
          </div>
          <Link
            className="button button--primary"
            href={`/student/mocks/${item.refId}?course=${courseId}`}
          >
            Open test
            <Icon name="arrow" />
          </Link>
        </div>
      </article>
    );
  }

  const returnTo = `/student/programmes/${courseId}/subjects/${subjectId}?item=${item.id}`;
  const open = card.attempts.find((attempt) => attempt.status === "in_progress");
  const latest = card.attempts.find((attempt) => attempt.status === "submitted");
  const state = mockState(card, courseId);
  const opens = state.kind === "not_open" || state.kind === "done" ? state.opens : undefined;
  const startLabel = open ? "Continue" : latest ? "Try again" : "Start practice";
  const resultHref = latest
    ? `/student/attempts/${latest.id}?returnTo=${encodeURIComponent(returnTo)}`
    : null;
  const error = testError && startErrors[testError] ? startErrors[testError] : null;
  const empty = card.questionCount === 0 && !open && !latest;
  const questions = `${card.questionCount} question${card.questionCount === 1 ? "" : "s"}`;

  return (
    <article className={styles.itemCard}>
      {header("Practice")}
      {error ? (
        <p className="notice notice--error" role="alert">
          {error}
        </p>
      ) : null}
      <div className={styles.testCard}>
        <span aria-hidden="true" className="typ">
          <Icon name="test" />
        </span>
        <div className={styles.testBody}>
          <h3>Practice</h3>
          <p className="muted">
            {empty
              ? "No questions yet. Check back later."
              : open
              ? `${questions}. Your answers are saved: carry on where you left off.`
              : `${questions}, no time limit. Answers and solutions show once you submit.`}
          </p>
        </div>
        <div className={styles.itemActions}>
          {empty ? null : state.kind === "done" && !state.canRetake ? (
            <RequestAttempt courseId={courseId} mockId={card.id} request={state.request} title={item.title} />
          ) : opens ? (
            <span className="pill">Opens {opens}</span>
          ) : (
            <form action={startAttemptAction}>
              <input name="mockId" type="hidden" value={card.id} />
              <input name="courseId" type="hidden" value={courseId} />
              <input name="returnTo" type="hidden" value={returnTo} />
              <TouchFlag />
              <SubmitButton pendingLabel="Starting…">
                {startLabel}
                <Icon name="arrow" />
              </SubmitButton>
            </form>
          )}
          {resultHref ? (
            <Link className="button button--secondary" href={resultHref}>
              View solutions
            </Link>
          ) : null}
        </div>
      </div>
    </article>
  );
}
