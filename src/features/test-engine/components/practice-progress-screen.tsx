import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { Pager } from "@/features/mentor/components/pager";
import { DeskDrawing, EmptyState } from "@/shared/ui";

import type { PracticeStudent } from "../practice-progress";
import type { listPracticeProgress } from "../queries/practice-progress";
import styles from "./practice-progress.module.css";

export const practiceProgressTitle = "Practice progress";

function Group({ heading, note, students }: { heading: string; note?: (student: PracticeStudent) => string; students: PracticeStudent[] }) {
  return (
    <section>
      <h3>{heading} ({students.length})</h3>
      {students.length === 0 ? <p className="muted">Nobody</p> : (
        <ul>
          {students.map((student) => (
            <li key={student.id}>
              {student.name}
              <span className="cell-sub">{note ? note(student) : student.email}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const tries = (student: PracticeStudent) =>
  [student.right === null ? "Awaiting score" : `${student.right} right`, student.submitted > 1 ? `${student.submitted} attempts` : null, student.open ? "trying again" : null]
    .filter(Boolean)
    .join(" · ");

// Who has not started, who is working and who has submitted, set by set: every
// student for an admin, their own for a mentor.
export function PracticeProgressScreen({ back, path, profile, progress }: {
  back: { href: string; label: string };
  path: string;
  profile: Profile;
  progress: Awaited<ReturnType<typeof listPracticeProgress>>;
}) {
  return (
    <RoleShell back={back} profile={profile} title={practiceProgressTitle}>
      {progress.sets.length === 0 ? (
        <EmptyState art={<DeskDrawing />} description="Once a module on a student's course has practice, who has started and who has submitted appears here." title="No practice yet" />
      ) : (
        <>
          <div className={styles.list}>
            {progress.sets.map((set) => (
              <details className="card" key={`${set.courseId}-${set.mockId}`}>
                <summary className={styles.summary}>
                  <span className={styles.name}>
                    <strong>{set.title}</strong>
                    <span className="cell-sub">{[set.courseTitle, set.moduleTitle].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className={styles.counts}>
                    <span className="pill">{set.notStarted.length} not started</span>
                    <span className="pill">{set.working.length} working</span>
                    <span className="pill moss">{set.submitted.length} submitted</span>
                  </span>
                </summary>
                <div className={styles.groups}>
                  <Group heading="Not started" students={set.notStarted} />
                  <Group heading="Working" note={(student) => `${student.answered} answered so far`} students={set.working} />
                  <Group heading="Submitted" note={tries} students={set.submitted} />
                </div>
              </details>
            ))}
          </div>
          <Pager href={(page) => `${path}?page=${page}`} page={progress.page} pageCount={progress.pageCount} />
        </>
      )}
    </RoleShell>
  );
}
