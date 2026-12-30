import { ScrollPanel } from "@/shared/ui/scroll-panel";
import { ContentSaveForm } from "./content-save-form";
import Link from "next/link";

import { ListSearch } from "@/features/admin/components/list-search";
import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { CollegeLogo, Panel, PanelLink, SubmitButton, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, withLogo } from "@/shared/ui";

import { saveCourseAction } from "../actions/create-course";
import { courseTitleMaxLength } from "../course-input";
import { courseLogoUrl } from "../course-logo";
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

// A create that failed lands back on the list without `?panel=`; the form
// re-opens so the reason sits beside the field it is about.
const createErrors = new Set<CourseListError>(["create-failed", "duplicate-title", "title-missing", "title-too-long"]);

interface CoursesScreenProps {
  courses: CourseListPage;
  error: CourseListError | null;
  notice: CourseNotice | null;
  panel: string | string[] | undefined;
  profile: Profile;
  search: string;
}

const dateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

export function CoursesScreen({ courses, error, notice, panel, profile, search }: CoursesScreenProps) {
  const { page, pageCount, rows, total } = courses;
  const firstOnPage = total === 0 ? 0 : (page - 1) * coursesPageSize + 1;
  const lastOnPage = (page - 1) * coursesPageSize + rows.length;
  const current = error && createErrors.has(error) ? "new-course" : panel;

  return (
    <RoleShell
      actions={
        <PanelLink className="button button--primary" name="new-course" title="New course">
          <Icon name="plus" />
          New course
        </PanelLink>
      }
      heading={programmesHeading}
      profile={profile}
      title="Courses"
    >
      {error ? (
        <p className="notice notice--error" role="alert">
          {courseListErrors[error]}
        </p>
      ) : null}

      {notice ? <p className="notice notice--success">{courseNotices[notice]}</p> : null}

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
          <PanelLink className="button button--primary" name="new-course" title="New course">
            Create the first one
          </PanelLink>
        </section>
      ) : (
        <section className="panel">
          <ScrollPanel height={rows.length > 15 ? "max(12rem, calc(100dvh - 290px))" : "auto"} label="Courses">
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
                        <CollegeLogo size="sm" src={courseLogoUrl(course.logoPath)} title={course.title} />
                        <Link href={buildCourseHref({ courseId: course.id })} prefetch>{course.title}</Link>
                      </span>
                    </TableCell>
                    <TableCell>{dateFormat.format(new Date(course.createdAt))}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollPanel>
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

      <Panel current={current} drop={["view"]} name="new-course" title="New course">
        {/*
          The Server Action is passed straight to the form, so this works with
          JavaScript disabled. No return URL travels in a field: the action
          rebuilds every destination from a literal path.
        */}
        <ContentSaveForm action={saveCourseAction} messages={courseNotices} errors={courseListErrors} className="stack-form admin-course-create">
          {/* Says which section this is, so the action creates the right kind
              and returns here rather than to ARS. */}
          <input name="kind" type="hidden" value="programme" />
          <label className="field">
            <span className="field__label">Name</span>
            <input
              className="input"
              maxLength={courseTitleMaxLength}
              name="title"
              placeholder="Tetr aptitude and case prep"
              required
              type="text"
            />
          </label>
          <p className="muted">Students see it once they&apos;re granted it. You&apos;ll build the curriculum next.</p>
          <SubmitButton pendingLabel="Creating…" variant="primary">
            Create and build
          </SubmitButton>
        </ContentSaveForm>
      </Panel>
    </RoleShell>
  );
}
