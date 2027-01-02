import { Suspense } from "react";
import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { PersonCell } from "@/features/auth/components/person-cell";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { ReportStatusForm, ReportStatusSaves } from "@/features/support/components/report-status-form";
import { RichText } from "@/features/test-engine/components/rich-text";
import { Panel, PanelLink, ScrollPanel } from "@/shared/ui";

import { alreadyInBankNote, pickInboxItem, setupSteps, type InboxItem } from "../inbox";
import { importIsInBank, type AdminTotals } from "../queries/inbox";
import { AdminInboxDetail } from "./admin-inbox-detail";
import { AdminInboxImportActions } from "./admin-inbox-import-actions";

// The admin's home (v9 `a-inbox`): the platform's totals, then a two-pane
// inbox. The list on the left is what needs attention, newest first; the
// selected item's detail and its action are on the right. Selection is
// `?item=<key>`, so it is a plain link and works without JavaScript.

const dateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

const pillByKind: Record<InboxItem["detail"]["kind"], { label: string; tone: string }> = {
  attempt: { label: "Request", tone: "ashoka" },
  cleanup: { label: "Cleanup", tone: "" },
  essay: { label: "Essay", tone: "clay" },
  flag: { label: "Flag", tone: "" },
  import: { label: "Import", tone: "sky" },
  mistake: { label: "Mistake", tone: "clay" },
  ticket: { label: "Ticket", tone: "ashoka" },
  unsolved: { label: "Question", tone: "clay" },
};

// v9 title-cases its row titles and headings at start-up. Applied here so the
// list and the selected item read the same. Names, codes and file names are
// left alone, as v9 leaves them.
const smallWords = new Set(["a", "an", "the", "and", "or", "but", "for", "nor", "of", "on", "in", "to", "at", "by", "with", "vs", "per", "from", "as", "into"]);

function titleCase(text: string): string {
  if (/^(Good |Welcome)|@|\.docx|[?!]|\.\s|\.$/.test(text)) return text;
  if (text.trim().split(/\s+/).length > 8) return text;
  return text.replace(/([A-Za-z][\w'’-]*)/g, (word: string, _group: string, offset: number) => {
    const lower = word.toLowerCase();
    const atStart = offset === text.search(/[A-Za-z]/);
    const afterStop = /[:·?]\s*$/.test(text.slice(0, offset));
    if (!atStart && !afterStop && smallWords.has(lower)) return word;
    return word === lower ? word[0].toUpperCase() + word.slice(1) : word;
  });
}

// The Create menu (v9's quick-create drawer): real links to the existing create
// screens, inside a Panel so it opens over the page as v9's drawer does.
const createLinks = [
  { href: "/admin/questions/new", icon: "question", label: "New question" },
  { href: "/admin/questions?panel=import", icon: "upload", label: "Import a paper" },
  { href: "/admin/mocks/new", icon: "clock", label: "New mock test" },
  { href: "/admin/users?panel=add-user", icon: "users", label: "Add a user" },
  { href: "/admin/documents?panel=upload-document", icon: "file", label: "Upload a document" },
] as const;

function CreatePanel({ current }: { current: string | string[] | undefined }) {
  return (
    <Panel current={current} name="create" title="Create">
      <div className="card flush admin-inbox__create">
        {createLinks.map((link) => (
          <Link className="row" href={link.href} key={link.href}>
            <span className="admin-typ admin-typ--video">
              <Icon name={link.icon} />
            </span>
            <span className="t grow">{link.label}</span>
            <Icon name="arrow" />
          </Link>
        ))}
      </div>
    </Panel>
  );
}

async function InBankNote({ batchId, pending, sourceRef }: { batchId: string; pending: number; sourceRef: string | null }) {
  if (!(await importIsInBank(batchId, sourceRef))) return null;
  return <p className="callout">{alreadyInBankNote(pending)} You can close this import.</p>;
}

function Detail({ item, userId }: { item: InboxItem; userId: string }) {
  const { detail } = item;
  switch (detail.kind) {
    case "import":
      return (
        <>
          <p className="muted">
            {detail.pending} {detail.pending === 1 ? "question waits" : "questions wait"} for you. Nothing reaches the bank until you approve it.
          </p>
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
          <Suspense fallback={null} key={detail.batchId}>
            <InBankNote batchId={detail.batchId} pending={detail.pending} sourceRef={detail.sourceRef} />
          </Suspense>
          <AdminInboxImportActions batchId={detail.batchId} pending={detail.pending} userId={userId} />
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
            <ReportStatusForm id={detail.id} primary status="resolved">Mark resolved</ReportStatusForm>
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
            <Link className="button button--ghost" href="/admin/activity">See activity log</Link>
          </div>
        </>
      );
    case "cleanup":
      return (
        <p className="muted">
          Deleted from Cospire on {dateFormat.format(new Date(item.at))}, but the {detail.resourceType === "video" ? "video in VdoCipher" : "stored file"} is still there.
          {detail.lastError ? ` Last error: ${detail.lastError}` : " It has not been retried yet."}
        </p>
      );
    case "attempt":
      return (
        <>
          <div className="note">
            <PersonCell email={detail.studentEmail} name={detail.studentName} />
          </div>
          <p className="muted">
            Has used every attempt at {detail.mockTitle}{detail.courseTitle ? ` in ${detail.courseTitle}` : ""} and asks for one more. The mock allows {detail.allowed}; only this student gets the extra one.
          </p>
        </>
      );
    case "essay":
      return (
        <>
          <p className="muted">
            {detail.studentName} has no mentor, so the essay in {detail.mockTitle} is yours to mark. The score is not final until then.
          </p>
          <div className="admin-inbox__actions">
            <Link className="button button--primary" href={`/admin/analytics/attempts/${detail.attemptId}`}>Mark the essay</Link>
            <Link className="button button--secondary" href="/admin/users">Assign a mentor</Link>
          </div>
        </>
      );
    case "unsolved":
      return (
        <>
          <p className="muted">
            {detail.students === 1 ? "1 student answered this question and got it wrong." : `${detail.students} students answered this question and none of them got it right.`} The marked answer may be wrong. If you correct it, the marks are worked out again.
          </p>
          <RichText className="admin-inbox__quote" text={detail.body} />
          <div className="admin-inbox__actions">
            <Link className="button button--primary" href={`/admin/questions/${detail.questionId}`}>Check the question</Link>
          </div>
        </>
      );
  }
}

export function AdminInbox({
  items,
  panel,
  profile,
  selected,
  totals,
}: {
  items: InboxItem[];
  panel: string | string[] | undefined;
  profile: Profile;
  selected: string | undefined;
  totals: AdminTotals;
}) {
  const current = pickInboxItem(items, selected);
  const figures = [
    { href: "/admin/users", icon: "users" as const, label: "students", value: totals.students },
    { href: "/admin/courses", icon: "book" as const, label: "courses", value: totals.courses },
    { href: "/admin/questions", icon: "question" as const, label: "questions in the bank", value: totals.questions },
    { href: "/admin/analytics", icon: "clock" as const, label: "mock attempts this week", value: totals.attemptsThisWeek },
  ];
  // An empty system gets its next steps instead of "Nothing needs you".
  const steps = !current && (totals.courses === 0 || totals.questions === 0) ? setupSteps(totals) : null;
  const heading = current ? (current.detail.kind === "cleanup" ? current.subtitle : titleCase(current.subtitle)) : "";

  return (
    <RoleShell
      actions={
        <PanelLink className="button button--primary" name="create" title="Create">
          <Icon name="plus" />
          Create
        </PanelLink>
      }
      navCounts={{ "/admin": items.length }}
      profile={profile}
      title="Inbox"
    >
      <div className="admin-inbox">
        <div className="g4">
          {figures.map((figure) => (
            <Link className="card admin-inbox__figure" href={figure.href} key={figure.label}>
              <span aria-hidden="true" className="summary-card__icon"><Icon name={figure.icon} /></span>
              <div>
                <div className="num">{figure.value.toLocaleString("en-IN")}</div>
                <div className="k">{figure.label}</div>
              </div>
            </Link>
          ))}
        </div>

        <ReportStatusSaves>
          <div className={current ? "admin-inbox__split" : undefined}>
            {current ? (
              <ScrollPanel height="auto" label="Inbox items">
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
                          <span className="t">{titleCase(item.title)}</span>
                          <span className={`pill ${pill.tone}`.trim()}>{pill.label}</span>
                        </span>
                        <span className="s">{item.subtitle}</span>
                      </Link>
                    );
                  })}
                </nav>
              </ScrollPanel>
            ) : null}
            {!current && !steps ? (
              <p className="muted">Nothing needs you.</p>
            ) : (
              <AdminInboxDetail
                attemptRequestId={current?.detail.kind === "attempt" ? current.detail.id : undefined}
                cleanupId={current?.detail.kind === "cleanup" ? current.detail.id : undefined}
                heading={current ? (
                  <>
                    <p className="k">{pillByKind[current.detail.kind].label}</p>
                    <h2>{heading}</h2>
                  </>
                ) : steps ? (
                  <>
                    <h2>Set Cospire up</h2>
                    <p className="muted">Nothing needs you yet. These are the steps to get students working, in order.</p>
                    <ol className="admin-inbox__steps">
                      {steps.map((step) => (
                        <li className={step.done ? "done" : undefined} key={step.label}>
                          <Link href={step.href}>{step.label}</Link>
                          {step.done ? <span className="k"> · done</span> : null}
                        </li>
                      ))}
                    </ol>
                  </>
                ) : null}
                label={current?.title}
              >
                {current ? <Detail item={current} userId={profile.id} /> : null}
              </AdminInboxDetail>
            )}
          </div>
        </ReportStatusSaves>
      </div>
      <CreatePanel current={panel} />
    </RoleShell>
  );
}
