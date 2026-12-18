import Link from "next/link";

import { getMentorSubmission } from "@/features/ars-review/queries/mentor-submissions";
import { SubmissionReview } from "@/features/ars-review/components/mentor-review-detail";
import { ReviewActionForm, ReviewActionScope } from "@/features/ars-review/components/review-action-scope";
import { Panel, PanelLink } from "@/shared/ui";
import { ScrollPanel } from "@/shared/ui/scroll-panel";
import { ReportActionForm } from "@/features/ars-report/components/report-action-form";
import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { CollegeLogo, DeskDrawing, EmptyState, SubmitButton, withLogo } from "@/shared/ui";

import { formatDate, initials } from "../format";
import {
  countByKind,
  inboxHref,
  inboxKindLabels,
  inboxKinds,
  itemKey,
  type InboxItem,
  type InboxKind,
} from "../inbox";
import { InboxShortcuts } from "./inbox-shortcuts";

const kindPill: Record<InboxKind, string> = { outcome: "ashoka", report: "moss", submission: "sky" };
const kindName: Record<InboxKind, string> = { outcome: "Outcome", report: "Report", submission: "Submission" };

const notices: Record<string, string> = {
  "offline-recorded": "Outcome recorded.",
  reviewed: "Marked reviewed.",
};

function errorText(error: string | undefined, reportError: string | undefined): string | null {
  if (reportError) return "That readiness report could not be started. Please try again.";
  if (!error) return null;
  return error === "earlier-round-first"
    ? "Finish the student’s earlier round before recording this outcome."
    : "That could not be saved. Please try again.";
}

interface ItemNav {
  previousHref: string;
}

function ItemDetail({ item, nav, panel }: { item: InboxItem; nav: ItemNav; panel?: string }) {
  switch (item.kind) {
    case "submission": return <SubmissionDetail id={item.id} nav={nav} />;
    case "outcome": return <OutcomeDetail item={item} nav={nav} panel={panel} />;
    case "report": return <ReportDetail item={item} />;
  }
}

async function SubmissionDetail({ id, nav }: { id: number; nav: ItemNav }) {
  const submission = await getMentorSubmission(id);
  if (!submission) return <section className="card"><p className="muted">This submission is no longer available.</p></section>;
  return <SubmissionReview from="inbox" previousHref={nav.previousHref} submission={submission} />;
}

function DetailHead({ item, sub }: { item: InboxItem; sub: string }) {
  return (
    <div className="mx-review__head">
      <div>
        <p className="k" style={withLogo}>
          <CollegeLogo size="sm" title={item.course} />
          {item.course}
        </p>
        <h2>{item.studentName}: {item.title}</h2>
        <p className="muted">{sub}</p>
      </div>
      <div className="mx-review__tags">
        <Link className="button button--ghost button--compact" href={`/mentor/students/${item.studentId}`}>Open profile</Link>
      </div>
    </div>
  );
}

function OutcomeDetail({ item, nav, panel }: { item: Extract<InboxItem, { kind: "outcome" }>; nav: ItemNav; panel?: string }) {
  const name = `record-${itemKey(item)}`;
  const first = item.studentName.split(" ")[0];
  return (
    <article className="card mx-review">
      <DetailHead item={item} sub="Held off the platform" />
      <p className="muted">
        Record how the {item.title.charAt(0).toLowerCase() + item.title.slice(1)} went. {first} sees the outcome.
      </p>
      <div className="mx-review__foot">
        <Link className="button button--ghost button--compact" href={nav.previousHref}>Previous</Link>
        <PanelLink className="button button--primary" name={name} title="Record outcome">Record outcome</PanelLink>
      </div>
      <Panel current={panel} name={name} title="Record outcome">
        <ReviewActionForm className="stack-form" operation="outcome">
          <input name="studentId" type="hidden" value={item.studentId} />
          <input name="roundId" type="hidden" value={item.roundId} />
          <label className="field">
            <span className="field__label">Outcome</span>
            <select className="input" defaultValue="completed" name="outcome">
              <option value="completed">Completed</option>
              <option value="passed">Passed</option>
              <option value="needs_follow_up">Needs follow-up</option>
            </select>
          </label>
          <label className="field">
            <span className="field__label">Note to {first}</span>
            <textarea className="input" maxLength={2000} name="note" rows={3} />
          </label>
          <div className="mx-review__foot">
            <SubmitButton pendingLabel="Saving…" variant="primary">
              Record outcome <Icon name="arrow" />
            </SubmitButton>
          </div>
        </ReviewActionForm>
      </Panel>
    </article>
  );
}

function ReportDetail({ item }: { item: Extract<InboxItem, { kind: "report" }> }) {
  return (
    <article className="card mx-review">
      <DetailHead item={item} sub={`All rounds done ${formatDate(item.at)}`} />
      <p className="muted">
        {item.reportId
          ? `The report is saved as a draft. Carry on where you left off.`
          : item.templateName
            ? `Every round of ${item.studentName.split(" ")[0]}’s journey is done. Write their readiness report from the ${item.templateName} template.`
            : "An admin needs to add a report template for this course before a report can be written."}
      </p>
      <div>
        {item.reportId ? (
          <Link className="button button--primary" href={`/mentor/reports/${item.reportId}`}>Continue the report <Icon name="arrow" /></Link>
        ) : item.templateId ? (
          <ReportActionForm operation="create">
            <input name="runId" type="hidden" value={item.runId} />
            <input name="templateId" type="hidden" value={item.templateId} />
            <SubmitButton pendingLabel="Starting…" variant="primary">Start the report <Icon name="arrow" /></SubmitButton>
          </ReportActionForm>
        ) : null}
      </div>
    </article>
  );
}

function sub(item: InboxItem): string {
  const when = item.kind === "outcome" ? "Off-platform round" : `${item.kind === "report" ? "All rounds done" : "Handed in"} ${formatDate(item.at)}`;
  return `${item.title} · ${when}`;
}

// The two-pane inbox (v9 m-inbox). The chosen item rides in `?item=`, so the
// whole screen works without JavaScript; each list entry is a plain link.
export function InboxScreen({
  all,
  error,
  kind,
  notice,
  panel,
  profile,
  reportError,
  selected,
  shown,
}: {
  all: InboxItem[];
  error?: string;
  kind: InboxKind | null;
  notice?: string;
  panel?: string;
  profile: Profile;
  reportError?: string;
  selected: InboxItem | null;
  shown: InboxItem[];
}) {
  const counts = countByKind(all);
  const problem = errorText(error, reportError);
  const index = selected ? shown.findIndex((item) => itemKey(item) === itemKey(selected)) : -1;
  const at = index < 0 ? 0 : index;
  const previousHref = inboxHref({ item: shown[Math.max(0, at - 1)], kind });
  const nextHref = inboxHref({ item: shown[Math.min(shown.length - 1, at + 1)], kind });
  const nav: ItemNav = {
    previousHref,
  };
  return (
    <RoleShell
      navCounts={{ "/mentor": all.length }}
      profile={profile}
      title="Inbox"
    >
      <div className="mx">
        <ReviewActionScope>
        {notice && notices[notice] ? <p className="notice notice--success" role="status">{notices[notice]}</p> : null}
        {problem ? <p className="notice notice--error" role="alert">{problem}</p> : null}
        {!selected ? (
          <EmptyState art={<DeskDrawing />} description="Handed-in work, outcomes to record and reports to write will show up here." title="You are all caught up" />
        ) : (
          <div className="mx-split">
            <div className="mx-pane">
              <nav aria-label="Filter the inbox" className="mx-chips">
                <Link aria-current={kind === null ? "true" : undefined} href={inboxHref({ kind: null })}>All {all.length}</Link>
                {inboxKinds.filter((entry) => counts[entry] > 0).map((entry) => (
                  <Link aria-current={kind === entry ? "true" : undefined} href={inboxHref({ kind: entry })} key={entry}>
                    {inboxKindLabels[entry]} {counts[entry]}
                  </Link>
                ))}
              </nav>
              <ScrollPanel label="Inbox items">
                <ul className="mx-list">
                  {shown.map((item) => (
                    <li key={itemKey(item)}>
                      <Link aria-current={itemKey(item) === itemKey(selected) ? "true" : undefined} href={inboxHref({ item, kind })}>
                        <span aria-hidden="true" className="mx-av mx-av--sm">{initials(item.studentName)}</span>
                        <span className="mx-list__text">
                          <span className="mx-list__name">{item.studentName}</span>
                          <span className="mx-list__sub" style={withLogo}>
                            <CollegeLogo size="sm" title={item.course} />
                            {sub(item)}
                          </span>
                          <span className="mx-list__tags">
                            <span className={`pill ${kindPill[item.kind]}`}>{kindName[item.kind]}</span>
                            {item.late ? <span className="pill clay">Late</span> : null}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </ScrollPanel>
              <p className="mx-tip">Tip: J and K move through the list.</p>
              <InboxShortcuts nextHref={nextHref} previousHref={previousHref} />
            </div>
            <ItemDetail item={selected} nav={nav} panel={panel} />
          </div>
        )}
        </ReviewActionScope>
      </div>
    </RoleShell>
  );
}
