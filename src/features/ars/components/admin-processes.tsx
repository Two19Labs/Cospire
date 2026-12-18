import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { ContentSaveForm } from "@/features/curriculum/components/content-save-form";
import { saveCourseAction } from "@/features/curriculum/actions/create-course";
import { courseTitleMaxLength } from "@/features/curriculum/course-input";
import {
  courseListErrors,
  courseNotices,
  type CourseListError,
  type CourseNotice,
} from "@/features/curriculum/list-params";

import type { AdminProcessRow } from "../queries/list-processes";
import { CollegeLogo, Panel, PanelLink, ScrollPanel, SubmitButton, withLogo } from "@/shared/ui";

// The ARS section's front page (v9 `a-ars`): one card per admission process,
// each carrying the rounds as a timeline and how many students hold it. A
// process with no rounds yet is drawn as a dashed draft.
//
// A process is still a `courses` row; `kind` is what makes it this one. The
// hidden field is a closed set, so it decides what is created and which screen
// the action returns to, and nothing else.

interface AdminProcessesProps {
  error: CourseListError | null;
  notice: CourseNotice | null;
  // `?panel=`, so the create panel opens from a real link and closes back here.
  panel: string | string[] | undefined;
  processes: AdminProcessRow[];
  profile: Profile;
}

// The page heading, shared with the loading skeleton.
export const arsHeading = "ARS Processes";

// Keep older bookmarked error links working. New failures stay in the form.
const createErrorCodes: CourseListError[] = [
  "create-failed",
  "duplicate-title",
  "sort-order-invalid",
  "title-missing",
  "title-too-long",
];

function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function AdminProcesses({ error, notice, panel, processes, profile }: AdminProcessesProps) {
  const createError = error && createErrorCodes.includes(error) ? error : null;
  const current = createError ? "new-process" : panel;

  return (
    <RoleShell
      actions={
        <>
          <PanelLink className="button button--secondary" name="build-from-document" title="Build from a document">
            Build from a document
          </PanelLink>
          <PanelLink className="button button--primary" name="new-process" title="New process">
            <Icon name="plus" />
            New process
          </PanelLink>
        </>
      }
      heading={arsHeading}
      profile={profile}
      title="ARS"
    >
      {error && !createError ? (
        <p className="notice notice--error" role="alert">
          {courseListErrors[error]}
        </p>
      ) : null}
      {notice ? <p className="notice notice--success">{courseNotices[notice]}</p> : null}

      {processes.length === 0 ? (
        <section className="empty-state">
          <span aria-hidden="true" className="empty-state__mark">
            <Icon name="grid" />
          </span>
          <h2>No processes yet.</h2>
          <p>A process holds the rounds a candidate works through for one institution.</p>
          <PanelLink className="button button--primary" name="new-process" title="New process">
            Create the first one
          </PanelLink>
        </section>
      ) : (
        <ScrollPanel label="ARS processes">
          <div className="g2">
            {processes.map((process) =>
              process.roundCount === 0 ? (
                <Link
                  className="card admin-process admin-process--draft"
                  href={`/admin/ars/${process.courseId}`}
                  key={process.courseId}
                >
                  <b style={withLogo}>
                    <CollegeLogo size="sm" title={process.courseTitle} />
                    {process.courseTitle}
                  </b>
                  <span className="muted">
                    Draft · no rounds yet · build it from {process.courseTitle}&apos;s admission document
                  </span>
                </Link>
              ) : (
                <Link className="card admin-process" href={`/admin/ars/${process.courseId}`} key={process.courseId}>
                  <b style={withLogo}>
                    <CollegeLogo size="sm" title={process.courseTitle} />
                    {process.courseTitle}
                  </b>
                  <ol className="admin-process__steps">
                    {process.rounds.map((round, index) => (
                      <li key={`${round}-${index}`}>
                        <i aria-hidden="true" />
                        {round}
                      </li>
                    ))}
                  </ol>
                  <span className="muted">
                    {countLabel(process.roundCount, "round", "rounds")} ·{" "}
                    {countLabel(process.studentCount, "student", "students")}
                  </span>
                </Link>
              ),
            )}
          </div>
        </ScrollPanel>
      )}

      <Panel current={current} drop={["view"]} name="new-process" title="New process">
        {createError ? (
          <p className="notice notice--error" role="alert">
            {courseListErrors[createError]}
          </p>
        ) : null}
        <ContentSaveForm action={saveCourseAction} errors={courseListErrors} messages={courseNotices} className="stack-form">
          {/*
            What makes this an ARS process rather than a programme. A closed set
            read server-side, so the form says which of two sections it belongs
            to and cannot steer the redirect anywhere else.
          */}
          <input name="kind" type="hidden" value="ars_process" />

          <label className="field">
            <span className="field__label">Name</span>
            <input
              className="input"
              maxLength={courseTitleMaxLength}
              name="title"
              placeholder="Masters' Union - ARS"
              required
              type="text"
            />
          </label>

          <SubmitButton variant="primary" pendingLabel="Adding…">
            Add process
          </SubmitButton>
        </ContentSaveForm>
      </Panel>

      <Panel current={current} drop={["view"]} name="build-from-document" title="Build from a document">
        <p className="muted">
          Choose the process whose admission document you want to use. The importer
          reads it and shows you the rounds before anything is created.
        </p>
        {processes.length === 0 ? (
          <p>
            There is no process yet.{" "}
            <PanelLink className="title-link" name="new-process" title="New process">
              Create one first
            </PanelLink>
            .
          </p>
        ) : (
          <ScrollPanel label="Choose a process" height={processes.length > 15 ? "50dvh" : "auto"}>
            <div className="card flush">
              {processes.map((process) => (
                <Link className="row" href={`/admin/ars/${process.courseId}?panel=import-process`} key={process.courseId}>
                  <span className="t grow">{process.courseTitle}</span>
                  <Icon name="arrow" />
                </Link>
              ))}
            </div>
          </ScrollPanel>
        )}
      </Panel>
    </RoleShell>
  );
}
