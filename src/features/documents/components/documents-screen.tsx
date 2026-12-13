import Link from "next/link";

import { ListSearch } from "@/features/admin/components/list-search";
import type { SectionView } from "@/features/admin/components/section-views";
import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/shared/ui";

import {
  buildDocumentsHref,
  documentListErrors,
  documentsPageSize,
  type DocumentListError,
} from "../list-params";
import type { DocumentListPage } from "../queries/list-documents";
import { UploadForm } from "./upload-form";

// The page heading, shared with the loading skeleton.
export const documentsHeading = "Documents";

export const documentViews: SectionView[] = [
  { description: "Search and open the documents in the library.", href: "/admin/documents", key: "list", label: "Documents" },
  { description: "Upload a PDF; choose who can read it afterwards.", href: "/admin/documents?view=add", key: "add", label: "Upload a PDF" },
];

interface DocumentsScreenProps {
  documents: DocumentListPage;
  error: DocumentListError | null;
  folder: string;
  folders: string[];
  profile: Profile;
  search: string;
  view: string;
}

export function DocumentsScreen({
  documents,
  error,
  folder,
  folders,
  profile,
  search,
  view,
}: DocumentsScreenProps) {
  const { page, pageCount, rows, total } = documents;
  const firstOnPage = total === 0 ? 0 : (page - 1) * documentsPageSize + 1;
  const lastOnPage = (page - 1) * documentsPageSize + rows.length;

  return (
    <RoleShell
      actions={
        view === "add" ? null : (
          <Link className="button button--primary" href="/admin/documents?view=add">
            <Icon name="upload" />
            Upload a PDF
          </Link>
        )
      }
      back={view === "add" ? { href: "/admin/documents", label: "Documents" } : undefined}
      description="PDFs in a protected viewer."
      heading={view === "add" ? "Upload a PDF" : documentsHeading}
      profile={profile}
      title="Documents"
    >
      {error ? (
        <p className="notice notice--error" role="alert">
          {documentListErrors[error]}
        </p>
      ) : null}

      {view === "list" ? <>
        <ListSearch
          action="/admin/documents"
          chips={[
            { current: !folder, href: buildDocumentsHref({ folder: "", page: 1, search }), label: "All" },
            ...folders.map((name) => ({ current: name === folder, href: buildDocumentsHref({ folder: name, page: 1, search }), label: name })),
          ]}
          clearHref="/admin/documents"
          defaultValue={search}
          hidden={folder ? { folder } : {}}
          label="Search documents"
          placeholder="Search documents"
        />
      <section className="panel">

        {rows.length === 0 ? (
          <p className="panel-empty">
            {search || folder
              ? "No document matches that filter. Try a different search or clear the filters."
              : "No documents yet. Upload the first one below."}
          </p>
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Document</TableHeaderCell>
                <TableHeaderCell>Folder</TableHeaderCell>
                <TableHeaderCell>Added</TableHeaderCell>
                <TableHeaderCell>
                  <span className="visually-hidden">Access</span>
                </TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <div className="admin-title-cell">
                      <span aria-hidden="true" className="admin-typ admin-typ--doc">
                        <Icon name="file" />
                      </span>
                      <Link href={`/admin/documents/${row.id}`}>{row.title}</Link>
                    </div>
                  </TableCell>
                  <TableCell>
                    {row.folder ? (
                      <span className="pill">{row.folder}</span>
                    ) : (
                      <span className="muted">Unfiled</span>
                    )}
                  </TableCell>
                  <TableCell>{row.createdAt.slice(0, 10)}</TableCell>
                  <TableCell className="table__actions">
                    <Link className="title-link" href={`/admin/documents/${row.id}`}>
                      Manage →
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {total === 0 ? null : (
          <nav aria-label="Pagination" className="pagination">
            <span className="pagination__count">
              Showing {firstOnPage}-{lastOnPage} of {total} documents
            </span>
            {pageCount > 1 ? (
              <>
                {page > 1 ? (
                  <Link
                    href={buildDocumentsHref({ folder, page: page - 1, search })}
                    rel="prev"
                  >
                    Previous
                  </Link>
                ) : (
                  <span>Previous</span>
                )}
                <span>
                  Page {page} of {pageCount}
                </span>
                {page < pageCount ? (
                  <Link
                    href={buildDocumentsHref({ folder, page: page + 1, search })}
                    rel="next"
                  >
                    Next
                  </Link>
                ) : (
                  <span>Next</span>
                )}
              </>
            ) : null}
          </nav>
        )}
      </section></> : null}

      {view === "add" ? <div className="two-col" id="upload">
        <section className="panel">
          <div className="panel__header">
            <div>
              <h2>Add to the library</h2>
            </div>
          </div>
          <UploadForm folders={folders} />
        </section>

        <aside className="summary-rail">
          <section className="panel">
            <div className="panel__header">
              <h2>Upload guidance</h2>
            </div>
            <div>
              <p className="summary-row">
                <span>File type</span>
                <strong>PDF</strong>
              </p>
              <p className="summary-row">
                <span>Maximum size</span>
                <strong>50 MB</strong>
              </p>
              <p className="summary-row">
                <span>Access</span>
                <strong>Granted per student</strong>
              </p>
            </div>
            <p className="field__hint">
              Uploading a document does not grant any student access. Open it
              afterwards to choose who can read it.
            </p>
          </section>
        </aside>
      </div> : null}
    </RoleShell>
  );
}
