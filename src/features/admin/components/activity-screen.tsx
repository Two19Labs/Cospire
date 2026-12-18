import Link from "next/link";

import { initialsOf } from "@/features/auth/components/person-cell";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { ScrollPanel, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from "@/shared/ui";

import { activityPageSize, buildActivityHref } from "../activity-params";
import type { ActivityScreenData, NamedFlag } from "../queries/activity-log";

// Shared with the loading skeleton so the two cannot drift.
export const activityTitle = "Activity log";
export const activityHeading = "Activity log";

// v9's format: "29th Nov ’26, 10:02 am" for a date and time, "27th Nov ’26"
// for the flag note.
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  hour: "numeric",
  hour12: true,
  minute: "2-digit",
  month: "short",
  timeZone: "Asia/Kolkata",
  year: "2-digit",
});
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Kolkata",
  year: "2-digit",
});

const eventLabels = { active: "Active", sign_in: "Signed in", sign_out: "Signed out" } as const;

const countWords = ["zero", "one", "two", "three", "four", "five", "six"];

function countWord(count: number): string {
  return countWords[count] ?? String(count);
}

function ordinal(day: number): string {
  const tens = day % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : (["th", "st", "nd", "rd"][day % 10] ?? "th");
  return `${day}${suffix}`;
}

function partsOf(format: Intl.DateTimeFormat, date: Date): Record<string, string> {
  return Object.fromEntries(format.formatToParts(date).map((part) => [part.type, part.value]));
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";
  const parts = partsOf(dateTimeFormat, date);
  return `${ordinal(Number(parts.day))} ${parts.month.replace("Sept", "Sep")} ’${parts.year}, ${parts.hour}:${parts.minute} ${parts.dayPeriod.toLowerCase()}`;
}

function formatDay(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "an unknown date";
  const parts = partsOf(dateFormat, date);
  return `${ordinal(Number(parts.day))} ${parts.month.replace("Sept", "Sep")} ’${parts.year}`;
}

// The flag note in v9's words: the person, what happened, and when.
function flagSentence({ flag, userName }: NamedFlag): string {
  if (flag.kind === "concurrent_sessions") {
    return `${userName} had ${countWord(flag.sessionCount)} sessions at once on ${formatDay(flag.firstOverlapAt)}.`;
  }
  return `${userName} was seen from ${countWord(flag.ipCount)} addresses: ${flag.ips.join(", ")}.`;
}

export function ActivityScreen({ data, profile }: { data: ActivityScreenData; profile: Profile }) {
  return (
    <RoleShell heading={activityHeading} profile={profile} title={activityTitle}>
      {data.status === "unavailable" ? (
        <section className="panel">
          <p className="panel-empty">The activity log is not set up on this database yet. It starts recording once its migration is applied.</p>
        </section>
      ) : (
        <>
          {data.flags.length > 0 ? (
            <div className="callout admin-activity__flag">
              <b>{data.flags.length} {data.flags.length === 1 ? "flag" : "flags"}:</b>{" "}
              {data.flags.map(flagSentence).join(" ")}{" "}
              <Link className="link" href="/admin">Review in inbox</Link>
            </div>
          ) : null}
          {data.flagsTruncated ? (
            <p className="notice">There was more activity than one screen reads; flags cover the earliest part of the window only.</p>
          ) : null}

          <ScrollPanel
            actions={data.pageCount > 1 ? (
              <nav aria-label="Pagination" className="pagination">
                <span className="pagination__count">
                  {`Showing ${(data.page - 1) * activityPageSize + 1}-${(data.page - 1) * activityPageSize + data.rows.length} of ${data.total} events`}
                </span>
                {data.page > 1 ? <Link href={buildActivityHref(data.page - 1)} rel="prev">Previous</Link> : <span>Previous</span>}
                <span>Page {data.page} of {data.pageCount}</span>
                {data.page < data.pageCount ? <Link href={buildActivityHref(data.page + 1)} rel="next">Next</Link> : <span>Next</span>}
              </nav>
            ) : null}
            label={activityHeading}
          >
            {data.rows.length === 0 ? (
              <p className="panel-empty">No sign-ins recorded yet.</p>
            ) : (
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeaderCell>Person</TableHeaderCell>
                    <TableHeaderCell>What happened</TableHeaderCell>
                    <TableHeaderCell>Date and time</TableHeaderCell>
                    <TableHeaderCell>IP address</TableHeaderCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {data.rows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        <div className="person">
                          <span aria-hidden="true" className="person__avatar">{initialsOf(row.userName, row.userEmail)}</span>
                          <div><strong>{row.userName}</strong></div>
                        </div>
                      </TableCell>
                      <TableCell>{eventLabels[row.eventType]}</TableCell>
                      <TableCell>{formatDateTime(row.occurredAt)}</TableCell>
                      <TableCell>{row.ip ? <code>{row.ip}</code> : <span className="muted">Unknown</span>}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </ScrollPanel>
        </>
      )}
    </RoleShell>
  );
}
