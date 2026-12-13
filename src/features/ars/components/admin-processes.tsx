import Link from "next/link";

import type { SectionView } from "@/features/admin/components/section-views";
import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { createCourseAction } from "@/features/curriculum/actions/create-course";
import { courseTitleMaxLength } from "@/features/curriculum/course-input";
import {
  courseListErrors,
  courseNotices,
  type CourseListError,
  type CourseNotice,
} from "@/features/curriculum/list-params";

import type { AdminProcessRow } from "../queries/list-processes";
import { CollegeLogo, SubmitButton, withLogo } from "@/shared/ui";

// The ARS section's own front page.
//
// It creates its own processes now. Until 2026-09-20 it could only list what
// the Programmes screen had made, and said so in its empty state -- "Create a
// programme first" -- which meant the two sections were separate in name and
// joined at the hip in practice. A section that cannot make the thing it is
// about is not a section.
//
// A process is still a `courses` row; `kind` is what makes it this one. The
// hidden field is a closed set, so it decides what is created and which screen
// the action returns to, and nothing else.

interface AdminProcessesProps {
  error: CourseListError | null;
  notice: CourseNotice | null;
  processes: AdminProcessRow[];
  profile: Profile;
  view: string;
}

export const arsViews: SectionView[] = [
  { description: "Every institution's admission process and its rounds.", href: "/admin/ars", key: "list", label: "ARS processes" },
  { description: "Start a process for an institution, then add its rounds.", href: "/admin/ars?view=add", key: "add", label: "Add a process" },
];

// The page heading, shared with the loading skeleton.
export const arsHeading = "ARS processes";

export function AdminProcesses({ error, notice, processes, profile, view }: AdminProcessesProps) {
  return (
    <RoleShell
      actions={
        view === "add" ? null : (
          <Link className="button button--primary" href="/admin/ars?view=add">
            <Icon name="plus" />
            New process
          </Link>
        )
      }
      back={view === "add" ? { href: "/admin/ars", label: "ARS processes" } : undefined}
      description={view === "add" ? "One per institution, named the way your team refers to it." : "One admission journey per college."}
      heading={view === "add" ? "New process" : arsHeading}
      profile={profile}
      title="ARS"
    >
      {error ? (
        <p className="notice notice--error" role="alert">
          {courseListErrors[error]}
        </p>
      ) : null}
      {notice ? <p className="notice notice--success">{courseNotices[notice]}</p> : null}

      {view !== "list" ? null : processes.length === 0 ? (
        <section className="empty-state">
          <span aria-hidden="true" className="empty-state__mark">
            <Icon name="grid" />
          </span>
          <h2>No processes yet.</h2>
          <p>A process holds the rounds a candidate works through for one institution.</p>
          <Link className="button button--primary" href="/admin/ars?view=add">
            Create the first one
          </Link>
        </section>
      ) : (
        <div className="g2">
          {processes.map((process) => (
            <Link className="card admin-process" href={`/admin/ars/${process.courseId}`} key={process.courseId}>
              <b style={withLogo}>
                <CollegeLogo size="sm" title={process.courseTitle} />
                {process.courseTitle}
              </b>
              <span className="muted">
                {process.roundCount ? `${process.roundCount} ${process.roundCount === 1 ? "round" : "rounds"}` : "No rounds yet · build the journey"}
              </span>
            </Link>
          ))}
        </div>
      )}

      {view === "add" ? <section className="card" id="new-process" style={{ maxWidth: "40rem" }}>
        <form action={createCourseAction} className="stack-form">
          {/*
            What makes this an ARS process rather than a programme. A closed set
            read server-side, so the form says which of two sections it belongs to
            and cannot steer the redirect anywhere else.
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
        </form>
      </section> : null}
    </RoleShell>
  );
}
