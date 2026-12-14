import Link from "next/link";

import { Icon, type IconName } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { ItemOutline, NextItemButton, type OutlineItem } from "@/features/student/components/item-outline";
import { ReportForm } from "@/features/support/components/report-form";
import { CollegeLogo, DeskDrawing, EmptyState, Panel, PanelLink, SubmitButton, withLogo } from "@/shared/ui";

import { markTextReadAction, openDocumentItemAction } from "../actions/record-progress";
import { itemTypeLabels, splitSections, studentItemHref, studentReturnHref, type CurriculumItemType } from "../curriculum";
import type { CurriculumSection } from "../queries/get-curriculum";
import type { ModuleView, ProgrammeView, StudentProgrammeRow } from "../queries/student-programmes";

const typeIcon: Record<CurriculumItemType, IconName> = {
  document: "file",
  test: "test",
  text: "read",
  video: "video",
};

const cta = (row: { complete: number; total: number }) => (row.complete === 0 ? "Start" : row.complete === row.total ? "Review" : "Resume");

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
  return (
    <RoleShell profile={profile} title="My Courses">
      {rows.length === 0 ? (
        <EmptyState
          art={<DeskDrawing />}
          description="When an administrator adds you to a course, it appears here."
          title="No courses yet."
        />
      ) : (
        <div className="stack">
          {rows.map((row) => (
            <ProgrammeCard key={row.id} row={row} />
          ))}
        </div>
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
          <CollegeLogo size="sm" title={row.title} />
        </p>
        <h2>{row.title}</h2>
        <p className="small muted course-card-wide__sub">{row.total === 0 ? "Nothing added yet" : `${row.complete} of ${row.total} items complete`}</p>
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
        <CollegeLogo size="xl" title={row.title} />
        <div>
          <h3>{row.title}</h3>
          <p className="small muted">{row.total === 0 ? "Nothing added yet" : `${row.complete} of ${row.total} items complete`}</p>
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

// One item of a module or course (v9's item row): done circle, the type tile,
// the title over a one-line meta, and an arrow. Text, video and test items are a
// link in full. A document opens through a form (opening records progress), so
// the whole row is its submit button.
function ItemRow({
  courseId,
  done,
  item,
  moduleId,
}: {
  courseId: number;
  done: boolean;
  item: ActionItem & { title: string };
  moduleId: number | null;
}) {
  const body = (
    <>
      <span aria-hidden="true" className={`chk${done ? " on" : ""}`}>
        {done ? <Icon name="check" /> : null}
      </span>
      <div aria-hidden="true" className="typ">
        <Icon name={typeIcon[item.type]} />
      </div>
      <div className="grow">
        <span className="t">{item.title}</span>
        {done ? <span className="sr-only">Complete</span> : null}
        <span className="meta">
          <span>
            <Icon name={typeIcon[item.type]} />
            {itemTypeLabels[item.type]}
          </span>
        </span>
      </div>
    </>
  );

  if (item.type === "document") {
    return (
      <form action={openDocumentItemAction} className="row mock-row item-row-form">
        <input name="courseId" type="hidden" value={courseId} />
        <input name="itemId" type="hidden" value={item.id} />
        {moduleId === null ? null : <input name="moduleId" type="hidden" value={moduleId} />}
        {body}
        {/* The row is the button: opening the document records progress, so the
            whole row submits rather than only the arrow. */}
        <SubmitButton className="item-row__hit" pendingLabel="Opening…" variant="ghost">
          <span className="sr-only">{done ? `Open ${item.title} again` : `Open ${item.title}`}</span>
          <Icon name="arrow" />
        </SubmitButton>
      </form>
    );
  }

  const href = studentItemHref(courseId, item, moduleId);
  if (!href) {
    return <div className="row mock-row">{body}</div>;
  }
  return (
    <Link className="row mock-row" href={href}>
      {body}
      <span aria-hidden="true" className="go">
        <Icon name="arrow" />
      </span>
    </Link>
  );
}

function ItemRows({
  complete,
  courseId,
  items,
  moduleId = null,
}: {
  complete: Set<number>;
  courseId: number;
  items: (ActionItem & { title: string })[];
  moduleId?: number | null;
}) {
  return (
    <div className="card flush">
      {items.map((item) => (
        <ItemRow courseId={courseId} done={complete.has(item.id)} item={item} key={item.id} moduleId={moduleId} />
      ))}
    </div>
  );
}

// The full mocks on a course (v9 "s-course"): the test's icon, its name, and a
// way in. v9 also prints each submitted mock's score and date; this list holds
// neither, so a submitted mock says "Submitted" and opens its test as before.
function MockRows({
  complete,
  courseId,
  items,
}: {
  complete: Set<number>;
  courseId: number;
  items: (ActionItem & { title: string })[];
}) {
  return (
    <div className="card flush">
      {items.map((item) => {
        const done = complete.has(item.id);
        const href = studentItemHref(courseId, item, null);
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
}

function SectionPanel({
  courseId,
  modules,
  recommendedId,
  section,
  view,
}: {
  courseId: number;
  recommendedId: number | null;
  modules: ProgrammeView["modules"] extends Map<number, infer M> ? M : never;
  section: CurriculumSection;
  view: ProgrammeView;
}) {
  const count = section.items.length + modules.length;
  return (
    <section className="sec">
      <div className="sh">
        <h2>{section.title}</h2>
      </div>
      {count === 0 ? (
        <div className="card">
          <p className="muted">Nothing here yet.</p>
        </div>
      ) : null}
      {modules.length > 0 ? (
        <div className="card flush">
          {modules.map((module) => (
            <Link className="row programme-module-row" href={`/student/programmes/${courseId}/modules/${module.id}`} key={module.id}>
              <div className="grow">
                <span className="t">{module.title}</span>
                {module.id === recommendedId ? <span className="pill sky">Recommended next</span> : null}
              </div>
              <div className="pbar mod-meter">
                <span aria-hidden="true" className={`bar${module.total > 0 && module.complete === module.total ? " done" : ""}`}>
                  <i style={{ width: `${module.percent}%` }} />
                </span>
                <span className="xs muted nowrap">
                  {module.complete} of {module.total}
                </span>
              </div>
              <span className="go" aria-hidden="true">
                <Icon name="arrow" />
              </span>
            </Link>
          ))}
        </div>
      ) : null}
      {section.items.length > 0 ? (
        <div className={modules.length > 0 ? "after" : undefined}>
          <ItemRows complete={view.complete} courseId={courseId} items={section.items} />
        </div>
      ) : null}
    </section>
  );
}

// One course (v9 "s-course"): the overall figure, then each subject with its modules.
export function StudentProgrammeScreen({
  profile,
  progressFailed,
  view,
}: {
  profile: Profile;
  progressFailed: boolean;
  view: ProgrammeView;
}) {
  const courseId = view.programme.id;
  const { mocks, subjects } = splitSections(view.sections);
  // The first module, in programme order, not yet complete here. Every module
  // stays open; this only points at one.
  const recommendedId =
    subjects.flatMap((section) => view.modules.get(section.id) ?? []).find((module) => module.complete < module.total)?.id ?? null;

  return (
    <RoleShell back={{ href: "/student/programmes", label: "My Courses" }} profile={profile} title={view.programme.title}>
      {progressFailed ? (
        <p className="notice notice--error" role="alert">
          Your progress could not be saved. Try again.
        </p>
      ) : null}

      <section aria-label="Your progress" className="card progress-card">
        <p className="num">
          {view.percent}
          <small>%</small>
        </p>
        <div className="grow">
          <div className={`bar${view.total > 0 && view.complete.size === view.total ? " done" : ""}`}>
            <i style={{ width: `${view.percent}%` }} />
          </div>
          <p className="small muted">
            {view.total === 0 ? "Nothing added yet" : `${view.complete.size} of ${view.total} items done`}
          </p>
        </div>
      </section>

      {subjects.length === 0 && !mocks ? (
        <div className="card">
          <p className="muted">Nothing has been added to this course yet.</p>
        </div>
      ) : null}

      {subjects.map((section) => (
        <SectionPanel courseId={courseId} key={section.id} recommendedId={recommendedId} modules={view.modules.get(section.id) ?? []} section={section} view={view} />
      ))}

      {mocks ? (
        <section aria-label="Full Mocks" className="sec">
          <div className="sh">
            <h2>Full Mocks</h2>
          </div>
          {mocks.items.length === 0 ? (
            <div className="card">
              <p className="muted">No mocks yet.</p>
            </div>
          ) : (
            <MockRows complete={view.complete} courseId={courseId} items={mocks.items} />
          )}
        </section>
      ) : null}
    </RoleShell>
  );
}

// One module (v9 "s-module"): its items in order, each with its own button.
export function StudentModuleScreen({ profile, progressFailed = false, view }: { profile: Profile; progressFailed?: boolean; view: ModuleView }) {
  const courseId = view.programme.id;
  return (
    <RoleShell
      back={{ href: `/student/programmes/${courseId}`, label: view.programme.title }}
      description={
        view.total === 0 ? undefined : (
          <span className="meta">
            <span>
              <Icon name="check" />
              {view.complete.size} of {view.total} done
            </span>
          </span>
        )
      }
      profile={profile}
      title={view.module.title}
    >
      {progressFailed ? (
        <p className="notice notice--error" role="alert">
          Your progress could not be saved. Try again.
        </p>
      ) : null}
      {view.items.length === 0 ? (
        <div className="card">
          <p className="muted">Nothing has been added to this module yet.</p>
        </div>
      ) : (
        <ItemRows complete={view.complete} courseId={courseId} items={view.items} moduleId={view.module.id} />
      )}
    </RoleShell>
  );
}

// A reading (v9 "s-reading"): breadcrumbs above the title, the type as its meta
// line, the text as prose, "Mark as read", the next item, the module's outline
// beside it, and the "Report it" drawer the page leaves in the URL's hands.
export function StudentReadingScreen({
  complete,
  courseId,
  done,
  item,
  moduleId = null,
  moduleTitle = null,
  outline,
  panel,
  profile,
  programmeTitle,
}: {
  complete: Set<number>;
  courseId: number;
  done: boolean;
  item: { body: string | null; id: number; title: string | null };
  moduleId?: number | null;
  moduleTitle?: string | null;
  outline: OutlineItem[];
  panel?: string;
  profile: Profile;
  programmeTitle: string;
}) {
  const reportPage = `/student/programmes/${courseId}/items/${item.id}${moduleId === null ? "" : `?module=${moduleId}`}`;

  return (
    <RoleShell
      description={
        <span className="meta">
          <span>
            <Icon name="read" />
            Reading
          </span>
        </span>
      }
      eyebrow={<ItemCrumbs courseId={courseId} moduleId={moduleId} moduleTitle={moduleTitle} programmeTitle={programmeTitle} />}
      profile={profile}
      title={item.title ?? "Reading"}
    >
      <div className="side">
        <div>
          <div className="card item-card">
            <div className="prose">
              {(item.body ?? "").split(/\n{2,}/).map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>
            <div className="item-foot">
              {done ? (
                <span className="pill moss">
                  <Icon name="check" /> Marked as read
                </span>
              ) : (
                <form action={markTextReadAction}>
                  <input name="courseId" type="hidden" value={courseId} />
                  <input name="itemId" type="hidden" value={item.id} />
                  {moduleId === null ? null : <input name="moduleId" type="hidden" value={moduleId} />}
                  <SubmitButton pendingLabel="Saving…">Mark as read</SubmitButton>
                </form>
              )}
              <NextItemButton courseId={courseId} currentId={item.id} items={outline} moduleId={moduleId} />
            </div>
          </div>
          <p className="xs muted item-report">
            Spotted a mistake?{" "}
            <PanelLink className="link xs" name="report-mistake" title="Report a mistake">
              Report it
            </PanelLink>
          </p>
        </div>
        <ItemOutline complete={complete} courseId={courseId} currentId={item.id} heading={moduleTitle ?? programmeTitle} items={outline} moduleId={moduleId} />
      </div>
      <Panel current={panel} name="report-mistake" title="Report a mistake">
        <p className="muted">Goes to the Cospire team with this page attached.</p>
        <ReportForm kind="mistake" page={reportPage} />
      </Panel>
    </RoleShell>
  );
}

// "Course / Module" above an item's title, each a link back (v9 ".crumbs").
export function ItemCrumbs({
  courseId,
  moduleId,
  moduleTitle,
  programmeTitle,
}: {
  courseId: number;
  moduleId: number | null;
  moduleTitle: string | null;
  programmeTitle: string;
}) {
  return (
    <span className="crumbs">
      <Link href={studentReturnHref(courseId, null)}>{programmeTitle}</Link>
      {moduleId !== null && moduleTitle ? (
        <>
          {" / "}
          <Link href={studentReturnHref(courseId, moduleId)}>{moduleTitle}</Link>
        </>
      ) : null}
    </span>
  );
}
