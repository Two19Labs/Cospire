import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from "@/shared/ui";

import type { MockSummary } from "../queries/mock-builder";

// The page heading, shared with the loading skeleton.
export const mocksHeading = "Mock tests";

export function MocksScreen({ profile, mocks, page, pageCount }: { profile: Profile; mocks: MockSummary[]; page: number; pageCount: number }) {
  return (
    <RoleShell
      actions={
        <>
          <Link className="button button--ghost" href="/admin/mocks/import-paper">
            <Icon name="upload" />
            Import a paper
          </Link>
          <Link className="button button--secondary" href="/admin/mocks/import">
            From question IDs
          </Link>
          <Link className="button button--primary" href="/admin/mocks/new">
            <Icon name="plus" />
            New mock
          </Link>
        </>
      }
      description="Build from the bank or an imported paper."
      heading={mocksHeading}
      profile={profile}
      title="Mock tests"
    >
      <section className="panel">
        {mocks.length === 0 ? (
          <p className="panel-empty">No mocks yet. Build the first one from the question bank.</p>
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Mock test</TableHeaderCell>
                <TableHeaderCell>Sections and questions</TableHeaderCell>
                <TableHeaderCell>Time limit</TableHeaderCell>
                <TableHeaderCell>Attempts allowed</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>
                  <span className="visually-hidden">Action</span>
                </TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {mocks.map((mock) => (
                <TableRow key={mock.id}>
                  <TableCell>
                    <Link href={`/admin/mocks/${mock.id}`}>{mock.title}</Link>
                  </TableCell>
                  <TableCell>
                    {mock.sectionCount} section{mock.sectionCount === 1 ? "" : "s"} · {mock.questionCount} Qs
                  </TableCell>
                  <TableCell>{mock.durationMinutes} min</TableCell>
                  <TableCell>{mock.maxAttempts}</TableCell>
                  <TableCell>
                    {/* D41. Only admins see this list, and a draft has to be
                        obvious here: students see nothing of it at all. */}
                    <span className={mock.status === "draft" ? "pill muted" : "pill moss"}>
                      {mock.status === "draft" ? "Draft" : "Published"}
                    </span>
                  </TableCell>
                  <TableCell className="table__actions">
                    <Link className="title-link" href={`/admin/mocks/${mock.id}`}>
                      Edit →
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {pageCount > 1 ? (
          <nav aria-label="Mock pagination" className="pagination">
            {page > 1 ? <Link href={`/admin/mocks?view=list&page=${page - 1}`}>Previous</Link> : <span>Previous</span>}
            <span>
              Page {page} of {pageCount}
            </span>
            {page < pageCount ? <Link href={`/admin/mocks?view=list&page=${page + 1}`}>Next</Link> : <span>Next</span>}
          </nav>
        ) : null}
      </section>
    </RoleShell>
  );
}
