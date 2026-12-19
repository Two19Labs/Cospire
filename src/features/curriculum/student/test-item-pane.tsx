import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";

import type { SubjectItem } from "../queries/student-programmes";

import styles from "./subject-player.module.css";

// Seam for a test item in the subject study screen's right pane. Today it is
// the existing test card: the item's title and a link into the test's
// instructions / exam window (`/student/mocks/<mockId>?course=<programme>`).
// The later inline topic-test chunk swaps this component's body for the inline
// quiz; everything around it (sidebar selection, top bar) stays the same.
export function TestItemPane({
  courseId,
  done,
  item,
}: {
  courseId: number;
  done: boolean;
  item: SubjectItem;
}) {
  return (
    <article className={styles.itemCard}>
      <header className={styles.itemHead}>
        <div>
          <p className={styles.itemMeta}>
            <Icon name="test" />
            Test
          </p>
          <h2 className={styles.itemTitle}>{item.title}</h2>
        </div>
        {done ? (
          <span className="pill moss">
            <Icon name="check" /> Done
          </span>
        ) : null}
      </header>
      {item.refId === null ? (
        <p className="muted">This test is not available yet.</p>
      ) : (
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
      )}
    </article>
  );
}
