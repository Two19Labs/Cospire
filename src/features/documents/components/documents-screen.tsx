import { ScrollPanel } from "@/shared/ui/scroll-panel";
import { ContentSaveForm } from "@/features/curriculum/components/content-save-form";
import Link from "next/link";

import { ListSearch } from "@/features/admin/components/list-search";
import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import {
  Input,
  WorkPopup,
  Panel,
  PanelLink,
  SubmitButton,
  Toast,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/shared/ui";

import { createFolderAction, deleteFolderAction, renameFolderAction } from "../actions/folders";
import {
  buildDocumentsHref,
  documentListErrors,
  documentNotices,
  documentsPageSize,
  type DocumentListError,
} from "../list-params";
import type { DocumentListPage } from "../queries/list-documents";
import styles from "./document-detail.module.css";
import { UploadForm } from "./upload-form";

// The page heading, shared with the loading skeleton.
export const documentsHeading = "Documents";

// v9's dates: "4th Oct ’26".
const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kolkata", year: "2-digit" });

function ordinal(day: number): string {
  const tens = day % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : (["th", "st", "nd", "rd"][day % 10] ?? "th");
  return `${day}${suffix}`;
}

export function formatDay(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";
  const parts = Object.fromEntries(dayFormat.formatToParts(date).map((part) => [part.type, part.value]));
  return `${ordinal(Number(parts.day))} ${parts.month.replace("Sept", "Sep")} ’${parts.year}`;
}

interface DocumentsScreenProps {
  documents: DocumentListPage;
  error: DocumentListError | null;
  folder: string;
  folders: string[];
  panel: string | undefined;
  profile: Profile;
  search: string;
}

export function DocumentsScreen({
  documents,
  error,
  folder,
  folders,
  panel,
  profile,
  search,
}: DocumentsScreenProps) {
  const { page, pageCount, rows, total } = documents;
  const firstOnPage = total === 0 ? 0 : (page - 1) * documentsPageSize + 1;
  const lastOnPage = (page - 1) * documentsPageSize + rows.length;

  return (
    <RoleShell
      actions={
        <>
          <PanelLink className="button button--secondary" name="new-folder" title="New folder">
            New folder
          </PanelLink>
          <PanelLink className="button button--primary" kind="work" name="upload-document" title="Upload a PDF">
            <Icon name="upload" />
            Upload a PDF
          </PanelLink>
        </>
      }
      heading={documentsHeading}
      profile={profile}
      title="Documents"
    >
      {error ? (
        <p className="notice notice--error" role="alert">
          {documentListErrors[error]}
        </p>
      ) : null}

      <Toast messages={documentNotices} />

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
        {folder && folders.includes(folder) ? (
          <div className="panel__header">
            <h2>{folder}</h2>
            <PanelLink className="button button--ghost button--compact" name="rename-folder" title="Rename folder">
              Rename folder
            </PanelLink>
          </div>
        ) : null}
        {rows.length === 0 && folder && !search && folders.includes(folder) ? (
          <div className="panel-empty">
            <p>This folder is empty.</p>
            <PanelLink className="button button--primary" kind="work" name="upload-document" title="Upload a PDF">
              Upload into this folder
            </PanelLink>
            <ContentSaveForm action={deleteFolderAction} className={styles.deleteFolder} errors={documentListErrors} messages={documentNotices}>
              <input name="name" type="hidden" value={folder} />
              <SubmitButton className="button--ghost" pendingLabel="Deleting…" variant="secondary">Delete this folder</SubmitButton>
            </ContentSaveForm>
          </div>
        ) : rows.length === 0 ? (
          <p className="panel-empty">
            {search || folder
              ? "No document matches that filter. Try a different search or clear the filters."
              : "No documents yet. Upload the first one."}
          </p>
        ) : (
          <ScrollPanel height={rows.length > 15 ? "max(12rem, calc(100dvh - 290px))" : "auto"} label="Documents">
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Document</TableHeaderCell>
                  <TableHeaderCell>Folder</TableHeaderCell>
                  <TableHeaderCell>Date added</TableHeaderCell>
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
                        <Link href={`/admin/documents/${row.id}`}>
                          <strong>{row.title}</strong>
                        </Link>
                      </div>
                    </TableCell>
                    <TableCell>
                      {row.folder ? (
                        <span className="pill">{row.folder}</span>
                      ) : (
                        <span className="muted">Unfiled</span>
                      )}
                    </TableCell>
                    <TableCell>{formatDay(row.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollPanel>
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
      </section>

      {/* v9 opens upload in a drawer; the old `?view=add` address maps here. */}
      <WorkPopup current={panel} drop={["view"]} name="upload-document" title="Upload a PDF">
        <UploadForm defaultFolder={folders.includes(folder) ? folder : ""} folders={folders} key={folder} />
      </WorkPopup>

      <Panel current={panel} name="new-folder" title="New folder">
        <ContentSaveForm action={createFolderAction} className="stack-form" errors={documentListErrors} messages={documentNotices}>
          <Input label="Folder name" maxLength={80} name="name" required />
          <SubmitButton pendingLabel="Saving…">Save</SubmitButton>
        </ContentSaveForm>
      </Panel>

      {folders.includes(folder) ? (
        <Panel current={panel} name="rename-folder" title="Rename folder">
          <ContentSaveForm action={renameFolderAction} className="stack-form" errors={documentListErrors} key={folder} messages={documentNotices}>
            <p className="muted">The documents in it move with it.</p>
            <input name="from" type="hidden" value={folder} />
            <Input defaultValue={folder} label="Folder name" maxLength={80} name="name" required />
            <SubmitButton pendingLabel="Saving…">Save</SubmitButton>
          </ContentSaveForm>
        </Panel>
      ) : null}
    </RoleShell>
  );
}
