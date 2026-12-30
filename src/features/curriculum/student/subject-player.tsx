import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { SubmitButton } from "@/shared/ui";

import { completeAndContinueAction } from "../actions/record-progress";
import type { StudentSubject, SubjectItem } from "../queries/student-programmes";

import { NavPending, OutlineToggle, StudyLayout } from "./study-layout";
import styles from "./subject-player.module.css";
import { SubjectItemPane } from "./subject-item-pane";
import { SubjectSidebar } from "./subject-sidebar";
import { previousItemId, subjectItemHref } from "./subject-sequence";
import { subjectClass } from "./subject-class";

// One subject's study screen (AceIPM layout): the outline sidebar on the left
// with progress and collapsible module groups, the selected item on the right,
// and Previous / Complete and Continue in the page's top bar. The selected item
// lives in `?item=`, so refresh and back land on the same item.
export function SubjectPlayerScreen({
  profile,
  progressFailed,
  selected,
  testError,
  view,
}: {
  profile: Profile;
  progressFailed: boolean;
  selected: SubjectItem | null;
  testError?: string;
  view: StudentSubject;
}) {
  const prevId = selected ? previousItemId(view.sequence, selected.id) : null;
  const href = (itemId: number) => subjectItemHref(view.course.id, view.subject.id, itemId);
  const selectedModule = selected
    ? view.modules.find((module) => module.items.some((item) => item.id === selected.id))
    : undefined;
  const classItems = selected ? subjectClass(selected, selectedModule?.items ?? null) : null;

  const actions = selected ? (
    <>
      <OutlineToggle />
      {prevId === null ? (
        <span
          aria-disabled="true"
          className={`button button--ghost ${styles.previous} ${styles.disabled}`}
        >
          <Icon name="back" />
          Previous
        </span>
      ) : (
        <Link
          className={`button button--ghost ${styles.previous}`}
          href={href(prevId)}
        >
          <Icon name="back" />
          Previous
          <NavPending />
        </Link>
      )}
      <form action={completeAndContinueAction}>
        <input name="courseId" type="hidden" value={view.course.id} />
        <input name="subjectId" type="hidden" value={view.subject.id} />
        <input name="itemId" type="hidden" value={selected.id} />
        <SubmitButton pendingLabel="Saving…">
          Complete and Continue
          <Icon name="arrow" />
        </SubmitButton>
      </form>
    </>
  ) : undefined;

  return (
    <RoleShell
      actions={actions}
      back={{ href: `/student/programmes/${view.course.id}`, label: view.course.title }}
      profile={profile}
      title={view.subject.title}
    >
      {/* The lesson comes first in the DOM, so a phone reads it before the
          outline; on a wide screen CSS puts the outline on the left. */}
      <StudyLayout>
        <section aria-label="Study item" className={styles.pane}>
          {progressFailed ? (
            <p className="notice notice--error" role="alert">
              Your progress could not be saved. Try again.
            </p>
          ) : null}
          {selected ? (
            <SubjectItemPane
              classItems={classItems}
              complete={view.complete}
              courseId={view.course.id}
              done={view.complete.has(selected.id)}
              item={selected}
              profile={profile}
              subjectId={view.subject.id}
              testError={testError}
            />
          ) : (
            <div className={styles.empty}>
              <p className="muted">Nothing has been added to this subject yet.</p>
            </div>
          )}
        </section>
        <SubjectSidebar selectedId={selected?.id ?? null} view={view} />
      </StudyLayout>
    </RoleShell>
  );
}
