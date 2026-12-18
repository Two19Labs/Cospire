import Link from "next/link";

import { ListSearch } from "@/features/admin/components/list-search";
import { initialsOf } from "@/features/auth/components/person-cell";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { SubmissionAnswers } from "@/features/ars-review/components/mentor-review-detail";
import type { MentorSubmissionDetail } from "@/features/ars-review/queries/mentor-submissions";
import {
  CollegeLogo,
  SubmitButton,
  ScrollPanel,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
  withLogo,
} from "@/shared/ui";

import {
  arsStatusLabels,
  arsSubmissionStatuses,
  arsSubmissionsPageSize,
  buildArsSubmissionsHref,
  type ArsSubmissionFilters,
  type ArsSubmissionStatus,
} from "../ars-submissions-params";
import type { ArsSubmissionListPage } from "../queries/list-ars-submissions";

// Shared with the loading skeletons so the two cannot drift.
export const arsSubmissionsTitle = "Submissions";
export const arsSubmissionsHeading = "Submissions";

const dateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
// v9's "Handed in on" column is a date, not a date and time.
const dayFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });
const statusTag = { draft: "pill muted", reviewed: "pill moss", submitted: "pill honey" } as const;

// v9 folds lateness into the review status: "Waiting, late" rather than a
// separate Late pill beside the date.
function listStatus(status: ArsSubmissionStatus, isLate: boolean): { label: string; tone: string } {
  if (status === "reviewed") return { label: arsStatusLabels.reviewed, tone: "pill moss" };
  if (status === "draft") return { label: arsStatusLabels.draft, tone: "pill muted" };
  return isLate ? { label: "Waiting, late", tone: "pill clay" } : { label: arsStatusLabels.submitted, tone: "pill honey" };
}

export function ArsSubmissionsScreen({
  filters,
  list,
  profile,
}: {
  filters: ArsSubmissionFilters;
  list: ArsSubmissionListPage;
  profile: Profile;
}) {
  const { page, pageCount, rows, total } = list;
  const filtered = filters.processId !== null || filters.status !== null || filters.search !== "";
  const activeFilterCount =
    (filters.processId !== null ? 1 : 0) + (filters.roundId !== null ? 1 : 0) + (filters.status !== null ? 1 : 0);
  const carried: Record<string, string> = {};
  if (filters.processId !== null) carried.process = String(filters.processId);
  if (filters.roundId !== null) carried.round = String(filters.roundId);
  if (filters.status !== null) carried.status = filters.status;
  const chips = [
    { current: filters.status === null, href: buildArsSubmissionsHref({ ...filters, page: 1, status: null }), label: "All" },
    { current: filters.status === "submitted", href: buildArsSubmissionsHref({ ...filters, page: 1, status: "submitted" }), label: "Waiting" },
    { current: filters.status === "reviewed", href: buildArsSubmissionsHref({ ...filters, page: 1, status: "reviewed" }), label: "Reviewed" },
  ];

  return (
    <RoleShell
      heading={arsSubmissionsHeading}
      profile={profile}
      title={arsSubmissionsTitle}
    >
      <ListSearch
        action="/admin/ars-submissions"
        chips={chips}
        clearHref={buildArsSubmissionsHref({ ...filters, page: 1, search: "" })}
        defaultValue={filters.search}
        hidden={carried}
        label="Search students"
        placeholder="Search students"
      >
        {/* Process and round are ours, not v9's; v9's filter bar has room only
            for status chips, so these live in the same disclosure the question
            bank uses. A plain GET form, so it works without JavaScript. */}
        {list.processes.length > 0 ? (
          <details className="ars-submissions__filters">
            <summary>{activeFilterCount > 0 ? `Filters (${activeFilterCount})` : "Filters"}</summary>
            <form action="/admin/ars-submissions" className="ars-submissions__filters-panel" method="get">
              {filters.search ? <input name="q" type="hidden" value={filters.search} /> : null}
              <label className="field" htmlFor="filter-process">
                <span className="field__label">Process</span>
                <select className="input input--compact" defaultValue={filters.processId ?? ""} id="filter-process" name="process">
                  <option value="">All processes</option>
                  {list.processes.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                </select>
              </label>
              {filters.processId !== null ? (
                <label className="field" htmlFor="filter-round">
                  <span className="field__label">Round</span>
                  <select className="input input--compact" defaultValue={filters.roundId ?? ""} id="filter-round" name="round">
                    <option value="">All rounds</option>
                    {list.rounds.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                  </select>
                </label>
              ) : null}
              <label className="field" htmlFor="filter-status">
                <span className="field__label">Status</span>
                <select className="input input--compact" defaultValue={filters.status ?? ""} id="filter-status" name="status">
                  <option value="">Any status</option>
                  {arsSubmissionStatuses.map((status) => <option key={status} value={status}>{arsStatusLabels[status]}</option>)}
                </select>
              </label>
              <div className="toolbar">
                <SubmitButton pendingLabel="Filtering…" variant="secondary">Apply</SubmitButton>
                {filtered ? <Link className="button button--ghost" href="/admin/ars-submissions">Clear</Link> : null}
              </div>
            </form>
          </details>
        ) : null}
      </ListSearch>

      <section className="panel">
        {rows.length === 0 ? (
          <p className="panel-empty">
            {filtered ? "No submission matches that search or filter." : "No student has started an ARS round yet."}
          </p>
        ) : (
          <ScrollPanel label="ARS submissions">
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeaderCell>Student</TableHeaderCell>
                  <TableHeaderCell>College and round</TableHeaderCell>
                  <TableHeaderCell>Review status</TableHeaderCell>
                  <TableHeaderCell>Handed in on</TableHeaderCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row) => {
                  const status = listStatus(row.status, row.isLate);
                  return (
                    <TableRow key={row.id}>
                      <TableCell>
                        <div className="person">
                          <span aria-hidden="true" className="person__avatar">{initialsOf(row.studentName, row.studentEmail)}</span>
                          <Link href={`/admin/ars-submissions/${row.id}`}><strong>{row.studentName}</strong></Link>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span style={withLogo}>
                          <CollegeLogo size="sm" title={row.processTitle} />
                          <span>
                            <span className="visually-hidden">{row.processTitle} </span>
                            {row.roundName}{row.attemptNo > 1 ? ` · attempt ${row.attemptNo}` : ""}
                          </span>
                        </span>
                      </TableCell>
                      <TableCell><span className={status.tone}>{status.label}</span></TableCell>
                      <TableCell>{row.submittedAt ? dayFormat.format(new Date(row.submittedAt)) : <span className="muted">Not yet</span>}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </ScrollPanel>
        )}

        {pageCount > 1 ? (
          <nav aria-label="Pagination" className="pagination">
            <span className="pagination__count">{`Showing ${(page - 1) * arsSubmissionsPageSize + 1}-${(page - 1) * arsSubmissionsPageSize + rows.length} of ${total} submissions`}</span>
            {page > 1 ? <Link href={buildArsSubmissionsHref({ ...filters, page: page - 1 })} rel="prev">Previous</Link> : <span>Previous</span>}
            <span>Page {page} of {pageCount}</span>
            {page < pageCount ? <Link href={buildArsSubmissionsHref({ ...filters, page: page + 1 })} rel="next">Next</Link> : <span>Next</span>}
          </nav>
        ) : null}
      </section>
    </RoleShell>
  );
}

// One submission, read-only. The answers and file links are the mentor
// screen's own component; the "Mark reviewed" form is left out, because the
// database lets only the assigned mentor review.
export function AdminArsSubmissionDetail({ profile, submission }: { profile: Profile; submission: MentorSubmissionDetail }) {
  return (
    <RoleShell back={{ href: "/admin/ars-submissions", label: "Submissions" }} heading={submission.studentName} profile={profile} title="ARS submission">
      <section className="panel">
        <div className="panel__header">
          <div>
            <h2>{submission.roundName}</h2>
            <p className="muted">{submission.courseTitle} · attempt {submission.attemptNo}{submission.isLate ? " · submitted late" : ""}{submission.reviewedAt ? ` · reviewed ${dateFormat.format(new Date(submission.reviewedAt))}` : ""}</p>
          </div>
          <span className={statusTag[submission.status]}>{arsStatusLabels[submission.status]}</span>
        </div>
        {submission.status === "draft" ? <p className="notice">A draft: the student has not handed this in, and may still change it.</p> : null}
        <ScrollPanel height="max(12rem, calc(100dvh - 320px))" label="Submission answers">
          <SubmissionAnswers answers={submission.answers} />
        </ScrollPanel>
      </section>
    </RoleShell>
  );
}
