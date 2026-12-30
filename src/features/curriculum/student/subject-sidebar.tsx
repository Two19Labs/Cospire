import Link from "next/link";

import { Icon, type IconName } from "@/features/auth/components/icon";

import { itemTypeLabels, type CurriculumItemType } from "../curriculum";
import type { StudentSubject } from "../queries/student-programmes";

import { LessonsDisclosure, NavPending } from "./study-layout";
import styles from "./subject-player.module.css";

const typeIcon: Record<CurriculumItemType, IconName> = {
  document: "file",
  test: "test",
  text: "read",
  video: "video",
};

export interface SidebarGroup {
  key: string;
  title: string;
  items: StudentSubject["sequence"];
}

// A subject's groups in order: its attached modules, then its direct items.
export function sidebarGroups(view: StudentSubject): SidebarGroup[] {
  return [
    ...view.modules.map((module) => ({
      key: `module-${module.id}`,
      items: module.items,
      title: module.title,
    })),
    ...(view.directItems.length > 0
      ? [{ key: "subject", items: view.directItems, title: "Subject items" }]
      : []),
  ];
}

function itemHref(courseId: number, subjectId: number, itemId: number) {
  return `/student/programmes/${courseId}/subjects/${subjectId}?item=${itemId}`;
}

// The subject outline: a progress bar at the top, then each module as a
// collapsible group of its ordered items with a type icon and a done tick.
// Native <details> gives collapse without any client JavaScript.
export function SubjectSidebar({
  selectedId,
  view,
}: {
  selectedId: number | null;
  view: StudentSubject;
}) {
  const groups = sidebarGroups(view);
  return (
    <aside aria-label={`${view.subject.title} outline`} className={styles.sidebar}>
      <LessonsDisclosure
        label={`Lessons in this subject (${view.complete.size} of ${view.total} done)`}
        selectedId={selectedId}
      >
        <div className={styles.progressHead}>
          <p className={styles.progressLabel}>Your progress</p>
          <p className={styles.progressPercent}>{view.percent}%</p>
        </div>
        <div
          aria-label={`${view.percent}% complete`}
          aria-valuemax={100}
          aria-valuemin={0}
          aria-valuenow={view.percent}
          className={`bar${view.total > 0 && view.complete.size === view.total ? " done" : ""}`}
          role="progressbar"
        >
          <i style={{ width: `${view.percent}%` }} />
        </div>
        <p className={styles.progressNote}>
          {view.total === 0
            ? "Nothing added yet"
            : `${view.complete.size} of ${view.total} items done`}
        </p>

        <nav aria-label={`${view.subject.title} items`} className={styles.groups}>
          {groups.map((group) => {
            const containsSelected = group.items.some((item) => item.id === selectedId);
            return (
              <details className={styles.group} key={group.key} open={containsSelected}>
                <summary className={styles.summary}>
                  <span className={styles.groupTitle}>{group.title}</span>
                  <span className={styles.groupCount}>{group.items.length}</span>
                </summary>
                {group.items.length === 0 ? (
                  <p className={styles.emptyGroup}>Nothing in this module yet.</p>
                ) : (
                  <ul className={styles.items}>
                    {group.items.map((item) => {
                      const done = view.complete.has(item.id);
                      const active = item.id === selectedId;
                      return (
                        <li key={item.id}>
                          <Link
                            aria-current={active ? "page" : undefined}
                            className={`${styles.item}${active ? ` ${styles.itemActive}` : ""}`}
                            href={itemHref(view.course.id, view.subject.id, item.id)}
                          >
                            <span
                              aria-hidden="true"
                              className={`chk${done ? " on" : ""}`}
                            >
                              {done ? <Icon name="check" /> : null}
                            </span>
                            <span
                              aria-hidden="true"
                              className={`typ ${styles.typeIcon}`}
                            >
                              <Icon name={typeIcon[item.type]} />
                            </span>
                            <span className={styles.itemTitle}>
                              <span className="sr-only">{itemTypeLabels[item.type]}: </span>
                              {item.title}
                            </span>
                            {done ? <span className="sr-only"> (done)</span> : null}
                            <NavPending />
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </details>
            );
          })}
        </nav>
      </LessonsDisclosure>
    </aside>
  );
}
