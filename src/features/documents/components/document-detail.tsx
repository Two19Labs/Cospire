import { Input, Panel, PanelLink } from "@/shared/ui";
import { SummaryCard } from "@/shared/ui/summary-card";
import { ScrollPanel } from "@/shared/ui/scroll-panel";
import { ContentSaveForm } from "@/features/curriculum/components/content-save-form";
import { PersonCell } from "@/features/auth/components/person-cell";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { DeleteLink } from "@/features/delete/components/delete-link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  SubmitButton,
  Toast,
} from "@/shared/ui";

import { accessLabel, canRead } from "../access-label";
import { updateDocumentAction } from "../actions/folders";
import { setDocumentAccessAction } from "../actions/set-document-access";
import {
  documentListErrors,
  documentNotices,
  type DocumentListError,
} from "../list-params";
import type { DocumentView } from "../queries/get-document-view";
import type { AccessStudent } from "../queries/list-document-access";
import styles from "./document-detail.module.css";
import { DocumentViewer } from "./document-viewer";
import { FolderField } from "./folder-field";

interface DocumentDetailProps {
  error: DocumentListError | null;
  folders: string[];
  panel?: string;
  studentId?: string;
  profile: Profile;
  students: AccessStudent[];
  view: DocumentView;
}

export function DocumentDetail({
  error,
  folders,
  panel,
  studentId,
  profile,
  students,
  view,
}: DocumentDetailProps) {
  const { document, fileUrl, watermark } = view;
  const grantedCount = students.filter(canRead).length;
  const selected = students.find((student) => student.id === studentId);

  return (
    <RoleShell
      // D42: a link, not a delete. The confirmation screen is where anything
      // is removed, and only after the title is typed out.
      actions={
        <>
          <PanelLink className="button button--secondary" name="document-edit" title="Rename or move">
            Rename or move
          </PanelLink>
          <DeleteLink id={document.id} type="document" />
        </>
      }
      back={{ href: "/admin/documents", label: "Documents" }}
      profile={profile}
      title={document.title}
    >
      {error ? (
        <p className="notice notice--error" role="alert">
          {documentListErrors[error]}
        </p>
      ) : null}

      <Toast messages={documentNotices} />
      <SummaryCard
        lines={[document.folder || "Unfiled", `Added ${document.createdAt.slice(0, 10)}`]}
        title="Document details"
      />

      <div className={styles.columns}>
        <section className="panel">
          <div className="panel__header">
            <div>
              <h2>Preview</h2>
              <p className="muted">
                Exactly what a student sees, watermarked with whoever is reading it
                — in this case you.
              </p>
            </div>
          </div>
          <DocumentViewer fileUrl={fileUrl} watermark={watermark} />
        </section>

        <section className="panel">
          <div className="panel__header">
            <div>
              <h2>Who can read this</h2>
              <p className="muted">
                {students.length === 0
                  ? "There are no active students to grant this to yet."
                  : `${grantedCount} of ${students.length} students have access.`}
              </p>
            </div>
          </div>

          {students.length === 0 ? (
            <p className="panel-empty">Students appear here once their accounts exist.</p>
          ) : (
            <ScrollPanel height={students.length > 15 ? "max(12rem, calc(100dvh - 290px))" : "auto"} label="Document access">
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Student</TableHeaderCell>
                    <TableHeaderCell>
                      <span className="visually-hidden">Action</span>
                    </TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {students.map((student) => (
                    <TableRow key={student.id}>
                      <TableCell>
                        <PersonCell email={student.email} name={student.name} />
                        <span className={`pill pill--${canRead(student) ? "active" : "disabled"} ${styles.state}`}>
                          {accessLabel(student)}
                        </span>
                      </TableCell>
                      <TableCell className="table__actions">
                        <PanelLink
                          className="button button--ghost button--compact"
                          extra={{ student: student.id }}
                          name="document-access"
                          title="Manage document access"
                        >
                          {student.granted ? "Manage" : "Grant access"}
                          <span className="visually-hidden"> for {student.name}</span>
                        </PanelLink>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollPanel>
          )}
        </section>
      </div>

      <Panel current={panel} name="document-edit" title="Rename or move">
        <ContentSaveForm action={updateDocumentAction} className="stack-form" errors={documentListErrors} messages={documentNotices}>
          <input name="documentId" type="hidden" value={document.id} />
          <Input defaultValue={document.title} label="Title" maxLength={200} name="title" required />
          <FolderField defaultValue={document.folder} folders={folders} key={document.folder} />
          <SubmitButton pendingLabel="Saving…">Save</SubmitButton>
        </ContentSaveForm>
      </Panel>

      <Panel current={panel} drop={["student"]} name="document-access" title="Manage document access">
        {selected ? (
          <>
            <PersonCell email={selected.email} name={selected.name} />
            <ContentSaveForm action={setDocumentAccessAction} messages={documentNotices} errors={documentListErrors}>
              <input
                name="documentId"
                type="hidden"
                value={document.id}
              />
              <input
                name="studentId"
                type="hidden"
                value={selected.id}
              />
              <input
                name="intent"
                type="hidden"
                value={selected.granted ? "revoke" : "grant"}
              />
              <SubmitButton
                className={selected.granted ? "button--ghost" : undefined}
                compact
                pendingLabel={selected.granted ? "Revoking…" : "Granting…"}
                variant={selected.granted ? "secondary" : "primary"}
              >
                {selected.granted ? "Revoke" : "Grant"}
              </SubmitButton>
            </ContentSaveForm>
          </>
        ) : <p className="muted">Choose a student from the list.</p>}
      </Panel>

    </RoleShell>
  );
}
