import Link from "next/link";

import { initialsOf } from "@/features/auth/components/person-cell";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { SubmitButton, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, Tabs, Toast } from "@/shared/ui";

import { setReportStatusAction } from "../actions";
import type { InboxPage, InboxRow } from "../queries";
import {
  buildInboxHref,
  inboxPageSize,
  kindLabels,
  statusLabels,
  type InboxFilters,
  type ReportKind,
} from "../support";
import { SupportFilter } from "./support-filter";

// The one review queue (D65): help tickets and reported mistakes from
// students, one tab each, newest first, open by default.

export const supportTitle = "Help and reports";

const supportToasts = { open: "Reopened", resolved: "Marked resolved" };

// v9's dates: "27th Nov ’26".
const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kolkata", year: "2-digit" });

function ordinal(day: number): string {
  const tens = day % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : (["th", "st", "nd", "rd"][day % 10] ?? "th");
  return `${day}${suffix}`;
}

function formatDay(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";
  const parts = Object.fromEntries(dayFormat.formatToParts(date).map((part) => [part.type, part.value]));
  return `${ordinal(Number(parts.day))} ${parts.month.replace("Sept", "Sep")} ’${parts.year}`;
}

function Student({ email, name }: { email: string; name: string }) {
  return (
    <div className="person">
      <span aria-hidden="true" className="person__avatar">{initialsOf(name, email)}</span>
      <div><strong>{name}</strong></div>
    </div>
  );
}

function StatusPill({ status }: { status: InboxRow["status"] }) {
  return <span className={status === "open" ? "pill sky" : "pill moss"}>{statusLabels[status]}</span>;
}

// Resolve or reopen one row, back to the same tab, filter and page. v9 gives
// tickets this button; the mistakes table keeps it beside the status, because
// the queue's resolve-and-reopen is not a function we can drop.
function RowAction({ filters, kind, row }: { filters: InboxFilters; kind: ReportKind; row: InboxRow }) {
  return (
    <form action={setReportStatusAction}>
      <input name="id" type="hidden" value={row.id} />
      <input name="status" type="hidden" value={row.status === "open" ? "resolved" : "open"} />
      <input name="view" type="hidden" value={kind} />
      <input name="filter" type="hidden" value={filters.status ?? "all"} />
      <input name="page" type="hidden" value={filters.page} />
      <SubmitButton compact pendingLabel="Saving…" variant="ghost">
        {row.status === "open" ? "Resolve" : "Reopen"}
      </SubmitButton>
    </form>
  );
}

function Pagination({ filters, kind, list }: { filters: InboxFilters; kind: ReportKind; list: InboxPage }) {
  const { page, pageCount, rows, total } = list;
  if (pageCount <= 1) return null;
  const firstOnPage = (page - 1) * inboxPageSize + 1;
  const lastOnPage = (page - 1) * inboxPageSize + rows.length;

  return (
    <nav aria-label="Pagination" className="pagination">
      <span className="pagination__count">{`Showing ${firstOnPage}-${lastOnPage} of ${total}`}</span>
      {page > 1 ? <Link href={buildInboxHref({ ...filters, kind, page: page - 1 })} rel="prev">Previous</Link> : <span>Previous</span>}
      <span>Page {page} of {pageCount}</span>
      {page < pageCount ? <Link href={buildInboxHref({ ...filters, kind, page: page + 1 })} rel="next">Next</Link> : <span>Next</span>}
    </nav>
  );
}

function EmptyQueue({ filters, kind }: { filters: InboxFilters; kind: ReportKind }) {
  return (
    <p className="panel-empty">
      {filters.status === "open" ? `No open ${kindLabels[kind].toLowerCase()}s.` : "Nothing matches this filter."}
    </p>
  );
}

function TicketsPane({ filters, kind, list }: { filters: InboxFilters; kind: ReportKind; list: InboxPage }) {
  return (
    <section className="panel">
      {list.rows.length === 0 ? (
        <EmptyQueue filters={filters} kind={kind} />
      ) : (
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Student</TableHeaderCell>
              <TableHeaderCell>Problem reported</TableHeaderCell>
              <TableHeaderCell>Raised on</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
              <TableHeaderCell className="table__actions">Action</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {list.rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell><Student email={row.reporterEmail} name={row.reporterName} /></TableCell>
                <TableCell><span style={{ whiteSpace: "pre-wrap" }}>{row.comment}</span></TableCell>
                <TableCell>{formatDay(row.createdAt)}</TableCell>
                <TableCell><StatusPill status={row.status} /></TableCell>
                <TableCell className="table__actions"><RowAction filters={filters} kind={kind} row={row} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <Pagination filters={filters} kind={kind} list={list} />
    </section>
  );
}

function MistakesPane({ filters, kind, list }: { filters: InboxFilters; kind: ReportKind; list: InboxPage }) {
  return (
    <section className="panel">
      {list.rows.length === 0 ? (
        <EmptyQueue filters={filters} kind={kind} />
      ) : (
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Student</TableHeaderCell>
              <TableHeaderCell>Question or page</TableHeaderCell>
              <TableHeaderCell>What they noticed</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {list.rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell><Student email={row.reporterEmail} name={row.reporterName} /></TableCell>
                <TableCell><code>{row.page}</code></TableCell>
                <TableCell><span style={{ whiteSpace: "pre-wrap" }}>{row.comment}</span></TableCell>
                <TableCell>
                  <div className="admin-support__status">
                    <StatusPill status={row.status} />
                    <RowAction filters={filters} kind={kind} row={row} />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <Pagination filters={filters} kind={kind} list={list} />
    </section>
  );
}

export function SupportScreen({
  filters,
  mistakes,
  notice,
  profile,
  tickets,
}: {
  filters: InboxFilters;
  mistakes: InboxPage;
  notice?: string;
  profile: Profile;
  tickets: InboxPage;
}) {
  // The tabs count open reports, as v9's labels do. Open is the default
  // filter, so its total is that count; when another filter is in force the
  // count is unknown and the label says only the tab's name.
  const openSuffix = (list: InboxPage) => (filters.status === "open" ? ` · ${list.total} open` : "");

  return (
    <RoleShell actions={<SupportFilter status={filters.status} />} profile={profile} title={supportTitle}>
      {notice === "failed" ? (
        <p className="notice notice--error" role="alert">That could not be changed. Reload and try again.</p>
      ) : null}
      <Tabs
        initial={filters.kind}
        label="Help and reports"
        param="view"
        tabs={[
          {
            content: <TicketsPane filters={filters} kind="ticket" list={tickets} />,
            key: "ticket",
            label: `Tickets${openSuffix(tickets)}`,
          },
          {
            content: <MistakesPane filters={filters} kind="mistake" list={mistakes} />,
            key: "mistake",
            label: `Reported mistakes${openSuffix(mistakes)}`,
          },
        ]}
      />
      <Toast messages={supportToasts} />
    </RoleShell>
  );
}
