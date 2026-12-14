import Link from "next/link";

import { analyticsPageSize, type MockListRow, type StudentListRow } from "@/features/analytics/queries/views";
import { initialsOf } from "@/features/auth/components/person-cell";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { formatMarks } from "@/features/test-engine/marks";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, Tabs } from "@/shared/ui";

// The admin's analytics (v9 "a-analytics"): the two views it tabs between,
// "By mock" and "By student", over the mocks and students the queries already
// list. v9's featured score-spread card and its last-score/accuracy columns
// need per-mock and per-student reads the landing does not make, so they are
// not drawn here; the mock and student detail routes carry them.

export const analyticsTitle = "Analytics";
export const analyticsHeading = "Analytics";

function Pager({ href, page, total }: { href: (page: number) => string; page: number; total: number }) {
  const pages = Math.max(1, Math.ceil(total / analyticsPageSize));
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="pagination">
      {page > 1 ? <Link href={href(page - 1)} rel="prev">Previous</Link> : <span>Previous</span>}
      <span>Page {page} of {pages}</span>
      {page < pages ? <Link href={href(page + 1)} rel="next">Next</Link> : <span>Next</span>}
    </nav>
  );
}

function MocksPane({ mocks, page, studentPage }: { mocks: { rows: MockListRow[]; total: number }; page: number; studentPage: number }) {
  const href = (value: number) => `/admin/analytics?mocks=${value}&students=${studentPage}&tab=mock`;
  return (
    <section className="panel">
      {mocks.rows.length === 0 ? (
        <p className="panel-empty">No mocks yet.</p>
      ) : (
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Mock test</TableHeaderCell>
              <TableHeaderCell className="admin-analytics__num">Attempts</TableHeaderCell>
              <TableHeaderCell className="admin-analytics__num">Students</TableHeaderCell>
              <TableHeaderCell className="admin-analytics__num">Average score</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {mocks.rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <Link href={`/admin/analytics/mocks/${row.id}`}>{row.title}</Link>
                </TableCell>
                <TableCell className="admin-analytics__num">
                  {row.scored + row.awaiting}
                  {row.awaiting ? <span className="cell-sub">{row.awaiting} awaiting score</span> : null}
                </TableCell>
                <TableCell className="admin-analytics__num">{row.students}</TableCell>
                <TableCell className="admin-analytics__num">{row.average === null ? "—" : formatMarks(row.average)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <Pager href={href} page={page} total={mocks.total} />
    </section>
  );
}

function StudentsPane({ page, mockPage, students }: { page: number; mockPage: number; students: { rows: StudentListRow[]; total: number } }) {
  const href = (value: number) => `/admin/analytics?mocks=${mockPage}&students=${value}&tab=student`;
  return (
    <section className="panel">
      {students.rows.length === 0 ? (
        <p className="panel-empty">No students yet.</p>
      ) : (
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Student</TableHeaderCell>
              <TableHeaderCell className="admin-analytics__num">Tests taken</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {students.rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <div className="person">
                    <span aria-hidden="true" className="person__avatar">{initialsOf(row.name, "")}</span>
                    <div>
                      <Link href={`/admin/analytics/students/${row.id}`}><strong>{row.name}</strong></Link>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="admin-analytics__num">{row.attempts}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <Pager href={href} page={page} total={students.total} />
    </section>
  );
}

export function AdminAnalyticsScreen({
  mocks,
  mockPage,
  profile,
  students,
  studentPage,
  tab,
}: {
  mocks: { rows: MockListRow[]; total: number };
  mockPage: number;
  profile: Profile;
  students: { rows: StudentListRow[]; total: number };
  studentPage: number;
  tab: string | undefined;
}) {
  return (
    <RoleShell description="Mocks across all students." heading={analyticsHeading} profile={profile} title={analyticsTitle}>
      <Tabs
        initial={tab}
        label="Analytics views"
        param="tab"
        tabs={[
          {
            content: <MocksPane mocks={mocks} page={mockPage} studentPage={studentPage} />,
            key: "mock",
            label: "By mock",
          },
          {
            content: <StudentsPane mockPage={mockPage} page={studentPage} students={students} />,
            key: "student",
            label: "By student",
          },
        ]}
      />
    </RoleShell>
  );
}
