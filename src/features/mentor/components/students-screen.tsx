import Link from "next/link";

import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { CollegeLogo, DeskDrawing, EmptyState, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, withLogo } from "@/shared/ui";

import { formatDate, initials } from "../format";
import type { StudentPage } from "../queries/students";

import { Pager } from "./pager";

function href(q: string, page: number): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/mentor/students?${query}` : "/mentor/students";
}

// v9 m-students: the mentor's assigned students, one row each. Only columns
// with data behind them: courses, ARS progress, the latest mock.
export function StudentsScreen({ profile, q, students }: { profile: Profile; q: string; students: StudentPage }) {
  const { page, pageCount, rows, total } = students;
  return (
    <RoleShell
      description={q ? `${total} matching “${q}”.` : `${total} ${total === 1 ? "student" : "students"} assigned to you.`}
      profile={profile}
      title="My students"
    >
      <div className="mx">
        <form action="/mentor/students" className="mx-search" role="search">
          <input aria-label="Search students" className="input" defaultValue={q} maxLength={60} name="q" placeholder="Search students" type="search" />
          <button className="button button--secondary" type="submit">Search</button>
          {q ? <Link className="button button--ghost" href="/mentor/students">Clear</Link> : null}
        </form>
        {rows.length === 0 ? (
          <EmptyState
            art={<DeskDrawing />}
            description={q ? "Try a different name or email." : "An admin assigns students to you. They will show up here."}
            title={q ? "No student matches" : "No students yet"}
          />
        ) : (
          <div className="card flush">
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Student</TableHeaderCell>
                  <TableHeaderCell>Courses</TableHeaderCell>
                  <TableHeaderCell>Application readiness</TableHeaderCell>
                  <TableHeaderCell>Last mock</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((student) => (
                  <TableRow key={student.id}>
                    <TableCell>
                      <Link className="mx-person" href={`/mentor/students/${student.id}`}>
                        <span aria-hidden="true" className="mx-av">{initials(student.name)}</span>
                        <span><b>{student.name}</b><small>{student.email}</small></span>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <span style={withLogo}>
                        {student.courseTitles.map((title, index) => <CollegeLogo key={index} size="sm" title={title} />)}
                        {student.courseCount}
                      </span>
                    </TableCell>
                    <TableCell>
                      {student.arsTotal === 0 ? <span className="muted">No ARS process</span> : (
                        <span className="mx-progress">
                          {student.arsTitles.map((title, index) => <CollegeLogo key={index} size="sm" title={title} />)}
                          <span className="bar"><i style={{ width: `${Math.round((student.arsDone / student.arsTotal) * 100)}%` }} /></span>
                          <span>{student.arsDone} of {student.arsTotal} rounds</span>
                          {student.arsWaiting > 0 ? <span className="pill sky">{student.arsWaiting} waiting</span> : null}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {student.lastMock ? (
                        <Link href={`/mentor/analytics/attempts/${student.lastMock.attemptId}`}>
                          {student.lastMock.score ?? "Awaiting score"}
                          <small className="mx-sub">{formatDate(student.lastMock.at)}{student.lastMock.proctored ? "" : " · unproctored"}</small>
                        </Link>
                      ) : <span className="muted">None yet</span>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <Pager href={(next) => href(q, next)} page={page} pageCount={pageCount} />
      </div>
    </RoleShell>
  );
}
