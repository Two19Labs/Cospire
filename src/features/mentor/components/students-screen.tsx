import Link from "next/link";
import { ScrollPanel } from "@/shared/ui/scroll-panel";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { CollegeLogo, DeskDrawing, EmptyState, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, collegeKey, withLogo } from "@/shared/ui";

import { formatDate, initials } from "../format";
import type { StudentPage, StudentRow } from "../queries/students";

import { Pager } from "./pager";

function href(q: string, page: number): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/mentor/students?${query}` : "/mentor/students";
}

// One logo per college, even when the student holds both a course and a
// process from it.
function collegeTitles(student: StudentRow): string[] {
  const seen = new Set<string>();
  const titles: string[] = [];
  for (const title of [...student.courseTitles, ...student.arsTitles]) {
    const key = collegeKey(title) ?? title;
    if (seen.has(key)) continue;
    seen.add(key);
    titles.push(title);
  }
  return titles;
}

// v9's "Current stage", from the rounds we know about. We do not store which
// college or round each student is currently on for the list, so this says
// where the ARS process stands rather than naming the round.
function stageOf(student: StudentRow): string {
  if (student.arsTotal === 0) return "No ARS process";
  if (student.arsWaiting > 0) return "Waiting for your review";
  if (student.arsDone >= student.arsTotal) return "All rounds done";
  if (student.arsDone === 0) return "Not started";
  return "In progress";
}

// v9 m-students: the mentor's assigned students, one row each. Only columns
// with data behind them: colleges, ARS progress, the latest mock, the stage.
export function StudentsScreen({ profile, q, students }: { profile: Profile; q: string; students: StudentPage }) {
  const { page, pageCount, rows, total } = students;
  return (
    <RoleShell
      description={q ? `${total} matching “${q}”` : undefined}
      profile={profile}
      title="My students"
    >
      <div className="mx">
        <form action="/mentor/students" className="mx-searchbar" role="search">
          <Icon name="search" />
          <input
            aria-label="Search students"
            defaultValue={q}
            maxLength={60}
            name="q"
            placeholder="Search students"
            type="search"
          />
          <button className="visually-hidden" type="submit">Search</button>
        </form>
        {rows.length === 0 ? (
          <EmptyState
            art={<DeskDrawing />}
            description={q ? "Try a different name or email." : "An admin assigns students to you. They will show up here."}
            title={q ? "No student matches" : "No students yet"}
          />
        ) : (
          <ScrollPanel label="Assigned students">
            <div className="card flush mx-students-table">
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Student</TableHeaderCell>
                    <TableHeaderCell>Colleges applying to</TableHeaderCell>
                    <TableHeaderCell>ARS progress</TableHeaderCell>
                    <TableHeaderCell>Last mock score</TableHeaderCell>
                    <TableHeaderCell>Current stage</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((student) => {
                    const progress = student.arsTotal ? Math.round((student.arsDone / student.arsTotal) * 100) : 0;
                    const colleges = collegeTitles(student);
                    return (
                      <TableRow key={student.id}>
                        <TableCell>
                          <span className="mx-person">
                            <span aria-hidden="true" className="mx-av mx-av--sm">{initials(student.name)}</span>
                            <span>
                              <Link className="mx-rowlink" href={`/mentor/students/${student.id}`}>{student.name}</Link>
                              <small>{student.email}</small>
                            </span>
                          </span>
                        </TableCell>
                        <TableCell>
                          {colleges.length ? (
                            <span style={withLogo}>
                              {colleges.map((title, index) => <CollegeLogo key={index} size="sm" title={title} />)}
                            </span>
                          ) : <span className="muted">None yet</span>}
                        </TableCell>
                        <TableCell>
                          {student.arsTotal === 0 ? <span className="muted">No ARS process</span> : (
                            <span className="mx-progress">
                              <span className="mx-progress__row">
                                <span className="bar"><i style={{ width: `${progress}%` }} /></span>
                                <span className="mx-progress__pct">{progress}%</span>
                              </span>
                              <span className="mx-progress__caption">{student.arsDone} of {student.arsTotal} rounds</span>
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          {student.lastMock ? (
                            <>
                              {student.lastMock.score ?? "Awaiting score"}
                              <small className="mx-sub">{formatDate(student.lastMock.at)}{student.lastMock.proctored ? "" : " · unproctored"}</small>
                            </>
                          ) : <span className="muted">No mocks yet</span>}
                        </TableCell>
                        <TableCell>{stageOf(student)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </ScrollPanel>
        )}
        <Pager href={(next) => href(q, next)} page={page} pageCount={pageCount} />
      </div>
    </RoleShell>
  );
}
