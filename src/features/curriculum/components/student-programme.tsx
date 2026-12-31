import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { mockState } from "@/features/test-engine/attempt-state";
import { MockActions } from "@/features/test-engine/components/mock-actions";
import actionStyles from "@/features/test-engine/components/mock-actions.module.css";
import { ScheduleCard } from "@/features/schedules/components/schedule-card";
import type { CourseSchedule } from "@/features/schedules/schedule";
import type { StudentMock } from "@/features/test-engine/queries/student-mocks";
import { CollegeLogo, DeskDrawing, EmptyState, withLogo } from "@/shared/ui";
import { ScrollPanel } from "@/shared/ui/scroll-panel";

import { courseLogoUrl } from "../course-logo";
import { splitSections, studentItemHref, uniqueItems, type CurriculumItemType } from "../curriculum";
import type { ProgrammeView, StudentProgrammeRow } from "../queries/student-programmes";
import { shortTitles } from "../short-titles";

import { blockAction, firstModules, moduleFinished } from "./student-programme-blocks";
import styles from "./student-programme.module.css";

const cta = (row: { complete: number; total: number }) => (row.total === 0 ? "Open" : row.complete === 0 ? "Start" : row.complete === row.total ? "Review" : "Resume");

// My courses (v9 "s-courses"): one wide card per course, the whole card the link.
export function StudentProgrammeList({
  page,
  pageCount,
  profile,
  rows,
}: {
  page: number;
  pageCount: number;
  profile: Profile;
  rows: StudentProgrammeRow[];
}) {
  const courseList = (
    <div className="stack">
      {rows.map((row) => (
        <ProgrammeCard key={row.id} row={row} />
      ))}
    </div>
  );
  return (
    <RoleShell profile={profile} title="My Courses">
      {rows.length === 0 ? (
        <EmptyState
          art={<DeskDrawing />}
          description="When an administrator adds you to a course, it appears here."
          title="No courses yet."
        />
      ) : (
        rows.length > 15 ? <ScrollPanel label="Courses">{courseList}</ScrollPanel> : courseList
      )}
      {pageCount > 1 ? (
        <nav aria-label="Pagination" className="pagination">
          {page > 1 ? <Link href={`/student/programmes?page=${page - 1}`} rel="prev">Previous</Link> : <span className="muted">Previous</span>}
          <span className="muted">
            Page {page} of {pageCount}
          </span>
          {page < pageCount ? <Link href={`/student/programmes?page=${page + 1}`} rel="next">Next</Link> : <span className="muted">Next</span>}
        </nav>
      ) : null}
    </RoleShell>
  );
}

// One course as a wide card: the title, the figure and bar, the button. The
// whole card is the link, so a phone has a large target.
export function ProgrammeCard({ row }: { row: StudentProgrammeRow }) {
  return (
    <Link className="card course-card-wide" href={`/student/programmes/${row.id}`}>
      <div className="course-card-wide__main">
        <p className="course-card-wide__school">
          <CollegeLogo size="sm" src={courseLogoUrl(row.logoPath)} title={row.title} />
        </p>
        <h2>{row.title}</h2>
        <p className="small muted course-card-wide__sub">{row.total === 0 ? "Nothing added yet" : `${row.complete} of ${row.total} ${row.total === 1 ? "item" : "items"} complete`}</p>
      </div>
      <div>
        <p className="num">
          {row.percent}
          <small>%</small>
        </p>
        <div className={`bar${row.total > 0 && row.complete === row.total ? " done" : ""}`}>
          <i style={{ width: `${row.percent}%` }} />
        </div>
      </div>
      <span className={`button ${row.complete === 0 ? "button--secondary" : "button--primary"}`}>{cta(row)}</span>
    </Link>
  );
}

// One course as a row of Home's "My courses" block (v9 "s-home").
export function CourseRow({ row }: { row: StudentProgrammeRow }) {
  return (
    <Link className="row pad course-row" href={`/student/programmes/${row.id}`}>
      <div className="course-row__head" style={withLogo}>
        <CollegeLogo size="xl" src={courseLogoUrl(row.logoPath)} title={row.title} />
        <div>
          <h3>{row.title}</h3>
          <p className="small muted">{row.total === 0 ? "Nothing added yet" : `${row.complete} of ${row.total} ${row.total === 1 ? "item" : "items"} complete`}</p>
        </div>
      </div>
      <div className="pbar">
        <span aria-hidden="true" className={`bar${row.total > 0 && row.complete === row.total ? " done" : ""}`}>
          <i style={{ width: `${row.percent}%` }} />
        </span>
        <b>{row.percent}%</b>
      </div>
      <span className={`button button--compact btn-slot ${row.complete === 0 ? "button--secondary" : "button--primary"}`}>{cta(row)}</span>
    </Link>
  );
}

interface ActionItem {
  id: number;
  refId: number | null;
  type: CurriculumItemType;
}

// The full mocks on a course (v9 "s-course"): the test's icon, its name, and
// what the student can do with it now (Start, Resume, View analysis, Retake).
function MockRows({
  complete,
  courseId,
  items,
  mocks,
}: {
  complete: Set<number>;
  courseId: number;
  items: (ActionItem & { title: string })[];
  mocks: StudentMock[];
}) {
  const rows = (
    <div className="card flush">
      {items.map((item) => {
        const done = complete.has(item.id);
        const href = studentItemHref(courseId, item, null);
        const mock = item.type === "test" ? mocks.find((entry) => entry.id === item.refId) : undefined;
        if (href && mock) {
          const state = mockState(mock, courseId);
          return (
            <div className={`row programme-mock-row ${actionStyles.row}`} key={item.id}>
              <div aria-hidden="true" className="typ">
                <Icon name="test" />
              </div>
              <div className="grow">
                <span className="t">{item.title}</span>
                {state.kind === "done" ? <span className="s">Submitted</span> : null}
              </div>
              <MockActions courseId={courseId} mockId={mock.id} startHref={href} state={state} title={item.title} />
            </div>
          );
        }
        const body = (
          <>
            <div aria-hidden="true" className="typ">
              <Icon name="test" />
            </div>
            <div className="grow">
              <span className="t">{item.title}</span>
              {done ? <span className="s">Submitted</span> : null}
            </div>
            {href && done ? <span className="button button--compact button--secondary">View test</span> : null}
            {href && !done ? <span className="pill programme-start">Start</span> : null}
          </>
        );
        return href ? (
          <Link className="row programme-mock-row" href={href} key={item.id}>
            {body}
          </Link>
        ) : (
          <div className="row programme-mock-row" key={item.id}>
            {body}
          </div>
        );
      })}
    </div>
  );
  return items.length > 15 ? <ScrollPanel label="Full mocks">{rows}</ScrollPanel> : rows;
}

// One course: each subject a full-width block with its progress, button and
// module list, then the Full mocks block when the course has full mocks.
// Nothing else lives on this screen.
export function StudentProgrammeScreen({
  profile,
  schedule,
  view,
}: {
  profile: Profile;
  schedule: CourseSchedule | null;
  view: ProgrammeView;
}) {
  const courseId = view.programme.id;
  const { mocks, subjects } = splitSections(view.sections);
  const mockItems = mocks?.items ?? [];
  const mockDone = mockItems.filter((item) => view.complete.has(item.id)).length;

  return (
    <RoleShell back={{ href: "/student/programmes", label: "My Courses" }} profile={profile} title={view.programme.title}>
      <div className="stack">
      {subjects.length === 0 && mockItems.length === 0 ? (
        <div className="card">
          <p className="muted">Nothing has been added to this course yet.</p>
        </div>
      ) : (
        <div className={styles.blocks}>
          {subjects.map((section) => {
            const modules = view.modules.get(section.id) ?? [];
            const subjectItems = uniqueItems([
              ...modules.flatMap((module) => module.items),
              ...section.items,
            ]);
            const total = subjectItems.length;
            const done = subjectItems.filter((item) => view.complete.has(item.id)).length;
            const percent = total === 0 ? 0 : Math.round((done / total) * 100);
            const { more, shown } = firstModules(modules);
            return (
              <section className={`card ${styles.block}`} key={section.id}>
                <div className={styles.head}>
                  <h2>{section.title}</h2>
                  {total === 0 ? null : (
                    <Link
                      className={`button button--compact ${done === 0 ? "button--secondary" : "button--primary"}`}
                      href={`/student/programmes/${courseId}/subjects/${section.id}`}
                    >
                      {blockAction(done, total)}
                    </Link>
                  )}
                </div>
                <div className="pbar">
                  <span aria-hidden="true" className={`bar${total > 0 && done === total ? " done" : ""}`}>
                    <i style={{ width: `${percent}%` }} />
                  </span>
                  <span className="small muted nowrap">
                    {total === 0 ? "Nothing added yet" : `${done} of ${total} done`}
                  </span>
                </div>
                {shown.length > 0 ? (
                  <ul className={styles.modules}>
                    {shown.map((module) => {
                      const finished = moduleFinished(module);
                      return (
                        <li key={module.id}>
                          <span aria-hidden="true" className={`chk${finished ? " on" : ""}`}>
                            {finished ? <Icon name="check" /> : null}
                          </span>
                          <span className={styles.moduleTitle}>{module.title}</span>
                          <span className="small muted nowrap">
                            {module.total} {module.total === 1 ? "item" : "items"}
                          </span>
                          {finished ? <span className="sr-only"> (done)</span> : null}
                        </li>
                      );
                    })}
                    {more > 0 ? <li className={`muted ${styles.more}`}>and {more} more</li> : null}
                  </ul>
                ) : null}
              </section>
            );
          })}
          {mockItems.length > 0 ? (
            <section className={`card ${styles.block}`}>
              <div className={styles.head}>
                <h2>Full mocks</h2>
                <Link
                  className={`button button--compact ${mockDone === 0 ? "button--secondary" : "button--primary"}`}
                  href={`/student/programmes/${courseId}/mocks`}
                >
                  {blockAction(mockDone, mockItems.length)}
                </Link>
              </div>
              <div className="pbar">
                <span
                  aria-hidden="true"
                  className={`bar${mockDone === mockItems.length ? " done" : ""}`}
                >
                  <i style={{ width: `${Math.round((mockDone / mockItems.length) * 100)}%` }} />
                </span>
                <span className="small muted nowrap">
                  {mockDone} of {mockItems.length} done
                </span>
              </div>
              <p className="small muted">
                {mockItems.length} full mock{mockItems.length === 1 ? "" : "s"}
              </p>
            </section>
          ) : null}
        </div>
      )}
      {schedule ? <ScheduleCard courseId={courseId} schedule={schedule} /> : null}
      </div>
    </RoleShell>
  );
}

// The course's Full mocks list, opened from its Full mocks card. Each mock is
// an ordinary test item of the programme's mocks section, opened with the
// programme carried so its attempts and results count here.
export function StudentFullMocksScreen({
  mocks: studentMocks,
  profile,
  view,
}: {
  mocks: StudentMock[];
  profile: Profile;
  view: ProgrammeView;
}) {
  const courseId = view.programme.id;
  const { mocks } = splitSections(view.sections);
  const mockItems = mocks?.items ?? [];
  const titles = shortTitles(mockItems.map((item) => item.title));
  const items = mockItems.map((item, index) => ({ ...item, title: titles[index]! }));
  return (
    <RoleShell
      back={{ href: `/student/programmes/${courseId}`, label: view.programme.title }}
      profile={profile}
      title="Full mocks"
    >
      {items.length === 0 ? (
        <div className="card">
          <p className="muted">No mocks yet.</p>
        </div>
      ) : (
        <MockRows complete={view.complete} courseId={courseId} items={items} mocks={studentMocks} />
      )}
    </RoleShell>
  );
}
