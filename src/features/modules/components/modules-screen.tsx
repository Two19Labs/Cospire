import { ScrollPanel } from "@/shared/ui/scroll-panel";
import { ContentSaveForm } from "@/features/curriculum/components/content-save-form";
import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { SubmitButton, Panel, PanelLink, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from "@/shared/ui";
import { ListSearch } from "@/features/admin/components/list-search";

import { createModuleAction } from "../actions/module-actions";
import { buildModuleHref, buildModulesHref, moduleMessages, moduleTitleMaxLength, modulesPageSize, type ModuleMessage } from "../modules";
import type { ModuleListPage } from "../queries/list-modules";

// The page heading, shared with the loading skeleton.
export const modulesHeading = "Modules";

interface ModulesScreenProps {
  message: ModuleMessage | null;
  modules: ModuleListPage;
  panel: string | string[] | undefined;
  profile: Profile;
  search: string;
}

export function ModulesScreen({ message, modules, panel, profile, search }: ModulesScreenProps) {
  const { page, pageCount, rows, total } = modules;
  const notice = message ? moduleMessages[message] : null;
  // A create failure lands back here without `?panel=`; open the form again so
  // the message sits beside the field it is about.
  const current = message === "title-invalid" || message === "create-failed" ? "new-module" : panel;

  return (
    <RoleShell
      actions={
        <>
          <Link className="button button--ghost" href="/admin/modules/practice">Practice progress</Link>
          <PanelLink className="button button--primary" name="new-module" title="New module">
            <Icon name="plus" />
            New module
          </PanelLink>
        </>
      }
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
          <ScrollPanel height={rows.length > 15 ? "max(12rem, calc(100dvh - 290px))" : "auto"} label="Modules">
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Module</TableHeaderCell>
                  <TableHeaderCell className="admin-modules__items">Items</TableHeaderCell>
                  <TableHeaderCell>Used in courses</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <Link prefetch href={buildModuleHref(row.id)}>{row.title}</Link>
                    </TableCell>
                    <TableCell className="admin-modules__items">{row.itemCount}</TableCell>
                    <TableCell>
                      {row.programmes.length === 0 ? (
                        <span className="muted">Not used yet</span>
                      ) : (
                        row.programmes.map((programme) => programme.title).join(", ")
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollPanel>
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

      <Panel current={current} drop={["m"]} name="new-module" title="New module">
        <ContentSaveForm action={createModuleAction} messages={moduleMessages} className="stack-form">
          <label className="field">
            <span className="field__label">Name</span>
            <input className="input" maxLength={moduleTitleMaxLength} name="title" placeholder="Time and Work" required type="text" />
          </label>
          <p className="muted">Name it, then add its items on the next screen.</p>
          <SubmitButton pendingLabel="Creating…" variant="primary">
            Create module
          </SubmitButton>
        </ContentSaveForm>
      </Panel>
    </RoleShell>
  );
}
