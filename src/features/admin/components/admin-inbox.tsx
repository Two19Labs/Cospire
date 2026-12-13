import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { PersonCell } from "@/features/auth/components/person-cell";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { retryCleanupAction } from "@/features/delete/actions/delete-actions";
import { setReportStatusAction } from "@/features/support/actions";
import { SubmitButton } from "@/shared/ui";

import { greeting, pickInboxItem, type InboxItem } from "../inbox";
import type { AdminTotals } from "../queries/inbox";

// The admin's home (v9 `a-inbox`): the platform's totals, then a two-pane
// inbox. The list on the left is what needs attention, newest first; the
// selected item's detail and its action are on the right. Selection is
// `?item=<key>`, so it is a plain link and works without JavaScript.

const dateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

const pillByKind: Record<InboxItem["detail"]["kind"], { label: string; tone: string }> = {
  cleanup: { label: "Cleanup", tone: "" },
  flag: { label: "Flag", tone: "" },
  import: { label: "Import", tone: "sky" },
  mistake: { label: "Mistake", tone: "clay" },
  ticket: { label: "Ticket", tone: "ashoka" },
};

// The Create menu (v9's quick-create drawer): links to the existing create
// screens. A <details>, so it opens without JavaScript.
const createLinks = [
  { href: "/admin/questions/new", icon: "question", label: "New question" },
  { href: "/admin/questions/import", icon: "file", label: "Import a paper" },
  { href: "/admin/mocks/new", icon: "clock", label: "New mock test" },
  { href: "/admin/users/new", icon: "users", label: "Add a user" },
  { href: "/admin/documents?view=add", icon: "file", label: "Upload a document" },
] as const;

export function CreateMenu() {
  return (
    <details className="admin-create">
      <summary className="button button--secondary">
        <Icon name="plus" />
        Create
      </summary>
      <div className="admin-create__menu">
        {createLinks.map((link) => (
          <Link className="row" href={link.href} key={link.href}>
            <span className="t grow">{link.label}</span>
            <Icon name="arrow" />
          </Link>
        ))}
      </div>
    </details>
  );
}

function Detail({ item }: { item: InboxItem }) {
  const { detail } = item;
  switch (detail.kind) {
    case "import":
      return (
        <>
          <p className="muted">{detail.pending} {detail.pending === 1 ? "question is" : "questions are"} staged and not yet in the bank. Nothing reaches the bank until you approve it.</p>
          <div className="g3 admin-inbox__tiles">
            {[
              [detail.pending, "to review"],
              [detail.approved, "already approved"],
              [detail.rejected, "rejected"],
            ].map(([value, label]) => (
              <div className="admin-inbox__tile" key={label}>
                <p className="num">{value}</p>
                <p className="k">{label}</p>
              </div>
            ))}
          </div>
          <Link className="button button--primary" href={`/admin/questions/import/${detail.batchId}`}>
            Review the import
            <Icon name="arrow" />
          </Link>
        </>
      );
    case "ticket":
    case "mistake":
      return (
        <>
          <div className="note">
            <PersonCell email={detail.reporterEmail} name={detail.reporterName} />
          </div>
          <p className="admin-inbox__quote">{detail.comment}</p>
          <p className="k">
            {dateFormat.format(new Date(item.at))} · on <code>{detail.page}</code>
          </p>
          <div className="admin-inbox__actions">
            <form action={setReportStatusAction}>
              <input name="id" type="hidden" value={detail.id} />
              <input name="status" type="hidden" value="resolved" />
              <input name="view" type="hidden" value={detail.kind} />
              <input name="filter" type="hidden" value="open" />
              <input name="page" type="hidden" value="1" />
              <SubmitButton pendingLabel="Saving…" variant="primary">Mark resolved</SubmitButton>
            </form>
            <Link className="button button--secondary" href={`/admin/support?view=${detail.kind}`}>
              Open in Help and reports
            </Link>
          </div>
        </>
      );
    case "flag":
      return (
        <>
          <div className="note">
            <PersonCell email={detail.userEmail} name={detail.userName} />
          </div>
          <p className="muted">
            {detail.flag === "concurrent_sessions"
              ? `${detail.sessionCount} sessions of this account were in use at the same time, first overlapping at ${dateFormat.format(new Date(item.at))}. A phone and a laptop is the usual cause, so it is worth a quick look, not a verdict.`
              : `This account was seen from ${detail.ips.length} addresses in the last day: ${detail.ips.join(", ")}. A change of network can do this innocently.`}
          </p>
          <div className="admin-inbox__actions">
            <Link className="button button--secondary" href="/admin/activity">See the activity log</Link>
          </div>
        </>
      );
    case "cleanup":
      return (
        <>
          <p className="muted">
            It was deleted from Cospire, but the {detail.resourceType === "video" ? "video in VdoCipher" : "stored file"} is still there.
            {detail.lastError ? ` Last error: ${detail.lastError}` : " It has not been retried yet."}
          </p>
          <div className="admin-inbox__actions">
            <form action={retryCleanupAction}>
              <input name="cleanupId" type="hidden" value={detail.id} />
              <SubmitButton pendingLabel="Removing…" variant="primary">Try again</SubmitButton>
            </form>
          </div>
        </>
      );
  }
}

export function AdminInbox({
  items,
  profile,
  selected,
  totals,
}: {
  items: InboxItem[];
  profile: Profile;
  selected: string | undefined;
  totals: AdminTotals;
}) {
  const firstName = profile.name?.trim().split(/\s+/)[0] || "there";
  const current = pickInboxItem(items, selected);
  const figures = [
    { href: "/admin/users", label: "students", value: totals.students },
    { href: "/admin/courses", label: "courses", value: totals.courses },
    { href: "/admin/questions", label: "questions in the bank", value: totals.questions },
    { href: "/admin/analytics", label: "mock attempts this week", value: totals.attemptsThisWeek },
  ];

  return (
    <RoleShell
      actions={<CreateMenu />}
      heading={`${greeting(new Date())}, ${firstName}`}
      navCounts={{ "/admin": items.length }}
      profile={profile}
      title="Inbox"
    >
      <div className="admin-inbox">
        <div className="g4">
          {figures.map((figure) => (
            <Link className="card admin-inbox__figure" href={figure.href} key={figure.label}>
              <p className="num">{figure.value.toLocaleString("en-IN")}</p>
              <p className="k">{figure.label}</p>
            </Link>
          ))}
        </div>

        {current ? (
          <div className="admin-inbox__split">
            <nav aria-label="Inbox" className="admin-inbox__list">
              {items.map((item) => {
                const pill = pillByKind[item.detail.kind];
                return (
                  <Link
                    aria-current={item.key === current.key ? "true" : undefined}
                    className={item.key === current.key ? "on" : undefined}
                    href={`/admin?item=${encodeURIComponent(item.key)}`}
                    key={item.key}
                    scroll={false}
                  >
                    <span className="admin-inbox__line">
                      <span className="t">{item.title}</span>
                      <span className={`pill ${pill.tone}`.trim()}>{pill.label}</span>
                    </span>
                    <span className="s">{item.subtitle}</span>
                  </Link>
                );
              })}
            </nav>
            <section aria-label={current.title} className="card admin-inbox__detail">
              <p className="k">{pillByKind[current.detail.kind].label}</p>
              <h2>{current.subtitle}</h2>
              <Detail item={current} />
            </section>
          </div>
        ) : (
          <section className="card admin-inbox__detail">
            <h2>Nothing needs you</h2>
            <p className="muted">No imports waiting, no open tickets or reported mistakes, no account flags and no deletions to finish.</p>
          </section>
        )}
      </div>
    </RoleShell>
  );
}
