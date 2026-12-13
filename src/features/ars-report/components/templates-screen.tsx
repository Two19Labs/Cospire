import Link from "next/link";

import type { SectionView } from "@/features/admin/components/section-views";
import { Icon } from "@/features/auth/components/icon";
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
  SubmitButton,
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

export const templateViews: SectionView[] = [
  { description: "The templates mentors write ARS reports from.", href: "/admin/report-templates", key: "list", label: "Report templates" },
  { description: "Name a template, then add its components.", href: "/admin/report-templates?view=add", key: "add", label: "New template" },
  { description: "Paste a template written as a document and build it in one go.", href: "/admin/report-templates/import", key: "import", label: "Import a template" },
];

export function TemplatesScreen({
  error,
  notice,
  profile,
  templates,
  view,
}: {
  error: TemplateError | null;
  notice: TemplateNotice | null;
  profile: Profile;
  templates: TemplateListPage;
  view: string;
}) {
  const { page, pageCount, rows } = templates;

  return (
    <RoleShell
      actions={
        view === "list" ? (
          <>
            <Link className="button button--secondary" href="/admin/report-templates/import">
              Import a template
            </Link>
            <Link className="button button--primary" href="/admin/report-templates?view=add">
              <Icon name="plus" />
              New template
            </Link>
          </>
        ) : null
      }
      back={view === "list" ? undefined : { href: "/admin/report-templates", label: "Report templates" }}
      description="The structure mentors write reports in."
      heading={view === "list" ? templatesHeading : "New template"}
      profile={profile}
      title="Report templates"
    >
      {error ? <p className="notice notice--error" role="alert">{templateErrorMessages[error]}</p> : null}
      {notice ? <p className="notice notice--success">{templateNoticeMessages[notice]}</p> : null}

      {view === "list" ? <section className="panel">
        {rows.length === 0 ? (
          <p className="panel-empty">No report template yet. Create one, or build one from a document.</p>
        ) : (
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
      </section> : null}

      {view === "add" ? <section className="card" id="new-template" style={{ maxWidth: "40rem" }}>
        <form action={createTemplateAction} className="stack-form">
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
        </form>
      </section> : null}
    </RoleShell>
  );
}
