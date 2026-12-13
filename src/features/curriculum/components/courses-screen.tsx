import Link from "next/link";

import { ListSearch } from "@/features/admin/components/list-search";
import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { CollegeLogo, SubmitButton, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, withLogo } from "@/shared/ui";

import { createCourseAction } from "../actions/create-course";
import { courseTitleMaxLength } from "../course-input";
import {
  buildCourseHref,
  buildCoursesHref,
  courseListErrors,
  courseNotices,
  coursesPageSize,
  type CourseListError,
  type CourseNotice,
} from "../list-params";
import type { CourseListPage } from "../queries/list-courses";

// The page heading, shared with the loading skeleton.
export const programmesHeading = "Courses";

// The one other view: the create form (v9 opens it from "New course").
export const programmeViews = [
  { description: "Every course, its curriculum and who can reach it.", href: "/admin/courses", key: "list", label: "Courses" },
  { description: "Name a new course, then build its curriculum.", href: "/admin/courses?view=add", key: "add", label: "New course" },
];

interface CoursesScreenProps {
  courses: CourseListPage;
  error: CourseListError | null;
  notice: CourseNotice | null;
  profile: Profile;
  search: string;
  view: string;
}

const dateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

export function CoursesScreen({ courses, error, notice, profile, search, view }: CoursesScreenProps) {
  const { page, pageCount, rows, total } = courses;
  const firstOnPage = total === 0 ? 0 : (page - 1) * coursesPageSize + 1;
  const lastOnPage = (page - 1) * coursesPageSize + rows.length;
  const adding = view === "add";

  return (
    <RoleShell
      actions={
        adding ? null : (
          <Link className="button button--primary" href="/admin/courses?view=add">
            <Icon name="plus" />
            New course
          </Link>
        )
      }
      back={adding ? { href: "/admin/courses", label: "Courses" } : undefined}
      description={adding ? "Students see a course once they are granted it." : "Granting a course grants everything in it."}
      heading={adding ? "New course" : programmesHeading}
      profile={profile}
      title="Courses"
    >
      {error ? (
        <p className="notice notice--error" role="alert">
          {courseListErrors[error]}
        </p>
      ) : null}

      {notice ? <p className="notice notice--success">{courseNotices[notice]}</p> : null}

      {adding ? (
        <section className="card" id="new-programme" style={{ maxWidth: "40rem" }}>
          {/*
            The Server Action is passed straight to the form, so this works with
            JavaScript disabled. No return URL travels in a field: the action
            rebuilds every destination from a literal path.
          */}
          <form action={createCourseAction} className="stack-form">
            {/* Says which section this is, so the action creates the right kind
                and returns here rather than to ARS. */}
            <input name="kind" type="hidden" value="programme" />
            <label className="field">
              <span className="field__label">Name</span>
              <input
                className="input"
                maxLength={courseTitleMaxLength}
                name="title"
                placeholder="Ashoka — aptitude prep"
                required
                type="text"
              />
            </label>
            {/* No ordering field: see `validateNewCourse`. Every course reads in creation order. */}
            <SubmitButton pendingLabel="Creating…" variant="primary">
              Create and build
            </SubmitButton>
          </form>
        </section>
      ) : (
        <>
          <ListSearch
            action="/admin/courses"
            clearHref="/admin/courses"
            defaultValue={search}
            label="Search courses"
            placeholder="Search courses"
          />

          {rows.length === 0 ? (
            <section className="empty-state">
              <span aria-hidden="true" className="empty-state__mark">
                <Icon name="book" />
              </span>
              <h2>{search ? "No course by that name." : "No courses yet."}</h2>
              <p>Courses group content: one per target institution per content type, such as “Ashoka — aptitude prep”.</p>
              <Link className="button button--primary" href="/admin/courses?view=add">
                Create the first one
              </Link>
            </section>
          ) : (
            <section className="panel">
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Course</TableHeaderCell>
                    <TableHeaderCell>Created</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((course) => (
                    <TableRow key={course.id}>
                      <TableCell>
                        <span style={withLogo}>
                          <CollegeLogo size="sm" title={course.title} />
                          <Link href={buildCourseHref({ courseId: course.id })}>{course.title}</Link>
                        </span>
                      </TableCell>
                      <TableCell>{dateFormat.format(new Date(course.createdAt))}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </section>
          )}

          {total === 0 ? null : (
            <nav aria-label="Pagination" className="pagination">
              <span className="pagination__count">{`Showing ${firstOnPage}-${lastOnPage} of ${total} courses`}</span>
              {pageCount > 1 ? (
                <>
                  {page > 1 ? <Link href={buildCoursesHref({ page: page - 1, search })} rel="prev">Previous</Link> : <span>Previous</span>}
                  <span>Page {page} of {pageCount}</span>
                  {page < pageCount ? <Link href={buildCoursesHref({ page: page + 1, search })} rel="next">Next</Link> : <span>Next</span>}
                </>
              ) : null}
            </nav>
          )}
        </>
      )}
    </RoleShell>
  );
}
