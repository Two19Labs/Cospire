import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { DeskDrawing, EmptyState } from "@/shared/ui";
import { ScrollPanel } from "@/shared/ui/scroll-panel";

import type { DocumentListPage, DocumentListRow } from "../queries/list-documents";

// The student's library (v9 "s-docs"): a search box, then the documents grouped
// by folder, each group a card of rows. The query is the same one the admin
// library uses with no extra filter: `documents_select_authorized` returns only
// the documents this student holds a content_access grant for, so what differs
// from the admin's screen is the database's decision, not this file's.
function groupByFolder(rows: DocumentListRow[]): [string, DocumentListRow[]][] {
  const groups = new Map<string, DocumentListRow[]>();
  for (const row of rows) {
    const key = row.folder || "Unfiled";
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups];
}

export function StudentDocumentsScreen({
  documents,
  profile,
  search,
}: {
  documents: DocumentListPage;
  profile: Profile;
  search: string;
}) {
  const { page, pageCount, rows } = documents;
  const href = (target: number) => `/student/documents?${new URLSearchParams({ ...(search ? { q: search } : {}), page: String(target) })}`;

  return (
    <RoleShell profile={profile} title="Documents">
      {rows.length === 0 && !search ? (
        <EmptyState
          art={<DeskDrawing />}
          description="When an administrator shares a document with you, it appears here."
          title="Nothing has been shared with you yet."
        />
      ) : (
        <>
          <form action="/student/documents" className="doc-search" role="search">
            <label className="doc-search__box">
              <Icon name="search" />
              <input aria-label="Search documents" defaultValue={search} maxLength={80} name="q" placeholder="Search documents" type="search" />
            </label>
            {/* v9's search is the field alone; Enter (or the phone's search key)
                submits, and this submit stays for the keyboard and screen
                reader without drawing a button v9 does not have. */}
            <button className="sr-only" type="submit">
              Search
            </button>
          </form>

          {rows.length === 0 ? (
            <div className="card">
              <p className="muted">No document matches “{search}”.</p>
            </div>
          ) : (
            <ScrollPanel label="Documents">
              {groupByFolder(rows).map(([folder, group]) => (
                <section className="sec group-head" key={folder}>
                  <div className="sh">
                    <h2>{folder}</h2>
                  </div>
                  <div className="card flush">
                    {group.map((row) => (
                      <Link className="row" href={`/student/documents/${row.id}`} key={row.id}>
                        <div aria-hidden="true" className="typ">
                          <Icon name="file" />
                        </div>
                        <div className="grow">
                          <span className="t">{row.title}</span>
                        </div>
                        <span aria-hidden="true" className="go">
                          <Icon name="arrow" />
                        </span>
                      </Link>
                  ))}
                </div>
              </section>
              ))}
            </ScrollPanel>
          )}
        </>
      )}

      {pageCount > 1 ? (
        <nav aria-label="Pagination" className="pagination">
          {page > 1 ? (
            <Link href={href(page - 1)} rel="prev">
              Previous
            </Link>
          ) : (
            <span className="muted">Previous</span>
          )}
          <span className="muted">
            Page {page} of {pageCount}
          </span>
          {page < pageCount ? (
            <Link href={href(page + 1)} rel="next">
              Next
            </Link>
          ) : (
            <span className="muted">Next</span>
          )}
        </nav>
      ) : null}
    </RoleShell>
  );
}
