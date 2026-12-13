import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { SubmitButton, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from "@/shared/ui";
import { ListSearch } from "@/features/admin/components/list-search";

import { createModuleAction } from "../actions/module-actions";
import { buildModuleHref, buildModulesHref, moduleMessages, moduleTitleMaxLength, modulesPageSize, type ModuleMessage } from "../modules";
import type { ModuleListPage } from "../queries/list-modules";

// The page heading, shared with the loading skeleton.
export const modulesHeading = "Modules";

interface ModulesScreenProps {
  message: ModuleMessage | null;
  modules: ModuleListPage;
  profile: Profile;
  search: string;
}

export function ModulesScreen({ message, modules, profile, search }: ModulesScreenProps) {
  const { page, pageCount, rows, total } = modules;
  const notice = message ? moduleMessages[message] : null;

  return (
    <RoleShell
      actions={
        <Link className="button button--primary" href="#new-module">
          <Icon name="plus" />
          New module
        </Link>
      }
      description="Build a topic once, then attach it to any course."
      heading={modulesHeading}
      profile={profile}
      title="Modules"
    >
      {notice ? (
        <p className={`notice ${notice.error ? "notice--error" : "notice--success"}`} role={notice.error ? "alert" : undefined}>
          {notice.text}
        </p>
      ) : null}

      <ListSearch action="/admin/modules" clearHref="/admin/modules" defaultValue={search} label="Search modules" placeholder="Search modules" />

      {rows.length === 0 ? (
        <section className="empty-state">
          <span aria-hidden="true" className="empty-state__mark">
            <Icon name="book" />
          </span>
          <h2>{search ? "No module by that title." : "No modules yet."}</h2>
          <p>A module is one topic, such as “Time and Work”, with its videos, documents, tests and readings in order.</p>
        </section>
      ) : (
        <section className="panel">
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Module</TableHeaderCell>
                <TableHeaderCell>Used in courses</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link href={buildModuleHref(row.id)}>{row.title}</Link>
                  </TableCell>
                  <TableCell>
                    {row.programmeCount === 0 ? (
                      <span className="muted">Not used yet</span>
                    ) : (
                      `${row.programmeCount} course${row.programmeCount === 1 ? "" : "s"}`
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      )}

      {pageCount > 1 ? (
        <nav aria-label="Pagination" className="pagination">
          <span className="pagination__count">
            {`Showing ${(page - 1) * modulesPageSize + 1}-${(page - 1) * modulesPageSize + rows.length} of ${total} modules`}
          </span>
          {page > 1 ? (
            <Link href={buildModulesHref({ page: page - 1, search })} rel="prev">
              Previous
            </Link>
          ) : (
            <span>Previous</span>
          )}
          <span>
            Page {page} of {pageCount}
          </span>
          {page < pageCount ? (
            <Link href={buildModulesHref({ page: page + 1, search })} rel="next">
              Next
            </Link>
          ) : (
            <span>Next</span>
          )}
        </nav>
      ) : null}

      <section className="panel panel--narrow" id="new-module">
        <div className="panel__header">
          <div>
            <h2>Add a module</h2>
            <p className="muted">Name it, then add its items on the next screen.</p>
          </div>
        </div>
        <form action={createModuleAction} className="stack-form">
          <label className="field">
            <span className="field__label">Title</span>
            <input className="input" maxLength={moduleTitleMaxLength} name="title" placeholder="Time and Work" required type="text" />
          </label>
          <SubmitButton pendingLabel="Creating…" variant="primary">
            Create module
          </SubmitButton>
        </form>
      </section>
    </RoleShell>
  );
}
