import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { ListSearch } from "@/features/admin/components/list-search";
import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { PanelLink, ScrollPanel, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from "@/shared/ui";

import { buildMocksHref, type MockStatusFilter } from "../mock-form";
import type { MockCounts, MockSummary } from "../queries/mock-builder";

// The page heading, shared with the loading skeleton.
export const mocksHeading = "Mock Tests";

async function Count({ counts, id, show }: { counts: Promise<Map<number, MockCounts>>; id: number; show: (row: MockCounts) => ReactNode }) {
  const row = (await counts).get(id);
  return row ? show(row) : "—";
}

export function MocksScreen({
  children,
  counts,
  mocks,
  page,
  pageCount,
  profile,
  search,
  status,
}: {
  children?: ReactNode;
  counts: Promise<Map<number, MockCounts>>;
  mocks: MockSummary[];
  page: number;
  pageCount: number;
  profile: Profile;
  search: string;
  status: MockStatusFilter | null;
}) {
  const filtered = Boolean(search || status);
  const chips = [
    { current: status === null, href: buildMocksHref({ page: 1, search, status: null }), label: "All" },
    { current: status === "published", href: buildMocksHref({ page: 1, search, status: "published" }), label: "Published" },
    { current: status === "draft", href: buildMocksHref({ page: 1, search, status: "draft" }), label: "Draft" },
  ];

  return (
    <RoleShell
      actions={
        <>
          <PanelLink className="button button--ghost" kind="work" name="import-paper" title="Import a paper as a mock">
            <Icon name="upload" />
            Import a paper
          </PanelLink>
          <PanelLink className="button button--secondary" kind="work" name="mock-ids" title="Build a mock from question IDs">
            From question IDs
          </PanelLink>
          <PanelLink className="button button--primary" name="new-mock" title="New mock">
            <Icon name="plus" />
            New mock
          </PanelLink>
        </>
      }
      heading={mocksHeading}
      profile={profile}
      title="Mock tests"
    >
      <ListSearch
        action="/admin/mocks"
        chips={chips}
        clearHref="/admin/mocks"
        defaultValue={search}
        hidden={status ? { status } : {}}
        label="Search mocks"
        placeholder="Search mocks"
      />

      <section className="panel">
        {mocks.length === 0 ? (
          <p className="panel-empty">
            {filtered
              ? "No mock matches that search or filter. Try another search or clear the filters."
              : "No mocks yet. Build the first one from the question bank."}
          </p>
        ) : (
          <ScrollPanel height="min(58vh, 38rem)" label="Mock tests">
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Mock test</TableHeaderCell>
                  <TableHeaderCell>Sections and questions</TableHeaderCell>
                  <TableHeaderCell>Time limit</TableHeaderCell>
                  <TableHeaderCell className="mocks-attempts">Attempts so far</TableHeaderCell>
                  <TableHeaderCell>Status</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {mocks.map((mock) => (
                  <TableRow key={mock.id}>
                    <TableCell>
                      <Link href={`/admin/mocks/${mock.id}`}>{mock.title}</Link>
                    </TableCell>
                    <TableCell>
                      <Suspense fallback={<span className="muted">Counting…</span>}>
                        <Count counts={counts} id={mock.id} show={(row) => `${row.sectionCount} section${row.sectionCount === 1 ? "" : "s"} · ${row.questionCount} Qs`} />
                      </Suspense>
                    </TableCell>
                    <TableCell>{mock.durationMinutes} min</TableCell>
                    <TableCell className="mocks-attempts">
                      <Suspense fallback={<span className="muted">…</span>}>
                        <Count counts={counts} id={mock.id} show={(row) => row.attemptCount} />
                      </Suspense>
                    </TableCell>
                    <TableCell>
                      {/* D41. Only admins see this list, and a draft has to be
                          obvious here: students see nothing of it at all. */}
                      <span className={mock.status === "draft" ? "pill muted" : "pill moss"}>
                        {mock.status === "draft" ? "Draft" : "Published"}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollPanel>
        )}
        {pageCount > 1 ? (
          <nav aria-label="Mock pagination" className="pagination">
            {page > 1 ? (
              <Link href={buildMocksHref({ page: page - 1, search, status })}>Previous</Link>
            ) : (
              <span>Previous</span>
            )}
            <span>
              Page {page} of {pageCount}
            </span>
            {page < pageCount ? (
              <Link href={buildMocksHref({ page: page + 1, search, status })}>Next</Link>
            ) : (
              <span>Next</span>
            )}
          </nav>
        ) : null}
      </section>
      {children}
    </RoleShell>
  );
}
