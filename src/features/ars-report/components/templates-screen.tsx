import type { ReactNode } from "react";
import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { AdminSaveForm } from "@/features/ars/components/admin-save-form";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";

import { createTemplateAction } from "../actions/template-actions";
import {
  buildTemplatesHref,
  templateErrorMessages,
  templateNoticeMessages,
  type TemplateError,
  type TemplateNotice,
} from "../list-params";
import type { TemplateListPage } from "../queries/list-templates";
import {
  Panel,
  PanelLink,
  ScrollPanel,
  SubmitButton,
  WorkPopup,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/shared/ui";

// The page heading, shared with the loading skeleton. v9 renders the screen
// title in title case, as it does "Mock Tests" and "Question Bank".
export const templatesHeading = "Report Templates";

export function TemplatesScreen({
  error,
  notice,
  profile,
  templates,
  panel,
  importer,
}: {
  error: TemplateError | null;
  notice: TemplateNotice | null;
  profile: Profile;
  templates: TemplateListPage;
  panel: string | undefined;
  importer: ReactNode;
}) {
  const { page, pageCount, rows } = templates;

  return (
    <RoleShell
      actions={
          <>
            <PanelLink className="button button--secondary" kind="work" name="import-template" title="Import a template">
              Import a template
            </PanelLink>
            <PanelLink className="button button--primary" name="new-template" title="New template">
              <Icon name="plus" />
              New template
            </PanelLink>
          </>
      }
      heading={templatesHeading}
      profile={profile}
      title="Report templates"
    >
      {error ? <p className="notice notice--error" role="alert">{templateErrorMessages[error]}</p> : null}
      {notice ? <p className="notice notice--success">{templateNoticeMessages[notice]}</p> : null}

      <section className="panel">
        {rows.length === 0 ? (
          <p className="panel-empty">No report template yet. Create one, or build one from a document.</p>
        ) : (
          <ScrollPanel label="Report templates">
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Template</TableHeaderCell>
                  <TableHeaderCell>ARS process</TableHeaderCell>
                  <TableHeaderCell className="admin-templates__parts">Parts</TableHeaderCell>
                  <TableHeaderCell>Weights assigned</TableHeaderCell>
                  <TableHeaderCell>Status</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <Link href={`/admin/report-templates/${row.id}`}>{row.name}</Link>
                    </TableCell>
                    <TableCell>{row.courseTitle ?? <span className="muted">Any process</span>}</TableCell>
                    <TableCell className="admin-templates__parts">{row.componentCount}</TableCell>
                    <TableCell>
                      {/* v9 marks the weights only: green at 100, honey otherwise.
                          A template that does not total 100 cannot be released. */}
                      <span className={row.weightageTotal === 100 ? "pill moss" : "pill honey"}>
                        {row.weightageTotal}%
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className={row.isActive ? "pill moss" : "pill muted"}>
                        {row.isActive ? "Active" : "Draft"}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollPanel>
        )}

        {pageCount > 1 ? (
          <nav aria-label="Pagination" className="pagination">
            {page > 1 ? (
              <Link href={buildTemplatesHref({ page: page - 1 })} rel="prev">Previous</Link>
            ) : (
              <span>Previous</span>
            )}
            <span>Page {page} of {pageCount}</span>
            {page < pageCount ? (
              <Link href={buildTemplatesHref({ page: page + 1 })} rel="next">Next</Link>
            ) : (
              <span>Next</span>
            )}
          </nav>
        ) : null}
      </section>

      <Panel current={panel} drop={["templateError", "templateNotice"]} name="new-template" title="New template">
        <AdminSaveForm action={createTemplateAction} errors={templateErrorMessages} messages={templateNoticeMessages} className="stack-form">
          <label className="field" htmlFor="template-name">
            <span className="field__label">Name</span>
            <input
              className="input"
              id="template-name"
              maxLength={120}
              name="name"
              placeholder="Application Readiness — Final Assessment"
              required
              type="text"
            />
          </label>
          <SubmitButton variant="primary" pendingLabel="Creating…">Create template</SubmitButton>
        </AdminSaveForm>
      </Panel>
      <WorkPopup current={panel} drop={["templateError", "templateNotice"]} name="import-template" title="Import a template">
        {importer}
      </WorkPopup>
    </RoleShell>
  );
}
