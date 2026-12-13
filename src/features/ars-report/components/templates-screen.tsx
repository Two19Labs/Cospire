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
import { SubmitButton } from "@/shared/ui";

// The page heading, shared with the loading skeleton.
export const templatesHeading = "Report templates";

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
  const { page, pageCount, rows, total } = templates;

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
        <div className="panel__header">
          <div>
            <h2>ARS report templates</h2>
            <p className="muted">A mentor cannot start a report until one exists.</p>
          </div>
          {total > 0 ? <span className="tag">{total} {total === 1 ? "template" : "templates"}</span> : null}
        </div>

        {rows.length === 0 ? (
          <p className="panel-empty">No template yet. Create one below, or build one from a document.</p>
        ) : (
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Template</th>
                  <th scope="col">ARS process</th>
                  <th scope="col">Components</th>
                  <th scope="col">Weightage</th>
                  <th scope="col">Status</th>
                  <th scope="col"><span className="visually-hidden">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <Link href={`/admin/report-templates/${row.id}`}>{row.name}</Link>
                    </td>
                    <td>{row.courseTitle ?? <span className="muted">Any process</span>}</td>
                    <td>{row.componentCount}</td>
                    <td>
                      {row.weightageTotal === 100 ? (
                        <span className="pill moss">{row.weightageTotal}% · Ready</span>
                      ) : (
                        // A template that does not total 100 cannot be released
                        // against, so the list says so rather than letting a
                        // mentor discover it at the end of writing a report.
                        <span className="pill sky">{row.weightageTotal}% · Incomplete</span>
                      )}
                    </td>
                    <td>
                      <span className={row.isActive ? "pill moss" : "pill muted"}>
                        {row.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="table__actions">
                      <Link className="title-link" href={`/admin/report-templates/${row.id}`}>Edit →</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
