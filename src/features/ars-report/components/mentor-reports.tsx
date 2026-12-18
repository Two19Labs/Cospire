import Link from "next/link";
import { ScrollPanel } from "@/shared/ui/scroll-panel";

import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { Pager } from "@/features/mentor/components/pager";
import { formatDate, initials } from "@/features/mentor/format";
import type { ReportRow, ReportStage } from "@/features/mentor/queries/reports";
import { DeskDrawing, EmptyState, CollegeLogo, SubmitButton, withLogo } from "@/shared/ui";

import { CreateReportForm, CreateReportScope } from "@/features/ars-report/components/report-action-form";
import { mentorReportsPageSize } from "../list-params";

const stages: ReportStage[] = ["to_write", "draft", "released"];
const stageLabel: Record<ReportStage, string> = { draft: "Drafts", released: "Released", to_write: "To write" };

function hrefFor(view: ReportStage | null, page: number): string {
  const params = new URLSearchParams();
  if (view) params.set("view", view);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/mentor/reports?${query}` : "/mentor/reports";
}

function Row({ row }: { row: ReportRow }) {
  const when = row.stage === "released"
    ? `Released ${formatDate(row.releasedAt)}${row.overallScore !== null ? ` · ${row.overallScore} / 100` : ""}`
    : row.stage === "draft"
      ? `Draft · all rounds done ${formatDate(row.completedAt)}`
      : `All rounds done ${formatDate(row.completedAt)}`;
  const action = row.stage === "released" ? "button--ghost" : row.stage === "draft" ? "button--secondary" : "button--primary";
  return (
    <div className="row">
      <span aria-hidden="true" className="mx-av mx-av--sm">{initials(row.studentName)}</span>
      <span className="grow">
        <span className="t">{row.studentName}</span>
        <span className="s" style={withLogo}>
          <CollegeLogo size="sm" title={row.courseTitle} />
          {row.courseTitle} · {when}
        </span>
      </span>
      {row.reportId ? (
        <Link className={`button button--compact ${action}`} href={`/mentor/reports/${row.reportId}`}>
          {row.stage === "released" ? "View" : "Continue"}
        </Link>
      ) : row.templateId ? (
        <CreateReportForm>
          <input name="runId" type="hidden" value={row.runId} />
          <input name="templateId" type="hidden" value={row.templateId} />
          <SubmitButton compact pendingLabel="Starting…" variant="primary">Start report</SubmitButton>
        </CreateReportForm>
      ) : <span className="pill muted">Admin template needed</span>}
    </div>
  );
}

// v9 m-reports: readiness reports for this mentor's students, grouped as
// to write, drafts and released. Grouped in memory: see `listReportRows`.
export function MentorReports({ page, profile, rows, view }: { page: number; profile: Profile; rows: ReportRow[]; view: string | undefined }) {
  const chosen = stages.find((stage) => stage === view) ?? null;
  const counts = Object.fromEntries(stages.map((stage) => [stage, rows.filter((row) => row.stage === stage).length])) as Record<ReportStage, number>;
  const ordered = stages.flatMap((stage) => rows.filter((row) => row.stage === stage && (!chosen || chosen === stage)));
  const pageCount = Math.max(1, Math.ceil(ordered.length / mentorReportsPageSize));
  const current = Math.min(page, pageCount);
  const slice = ordered.slice((current - 1) * mentorReportsPageSize, current * mentorReportsPageSize);

  const groups = stages.map((stage) => {
    const group = slice.filter((row) => row.stage === stage);
    return group.length ? (
      <section className="mx-report-group" key={stage}>
        <div className="sh"><h2>{stageLabel[stage]}</h2></div>
        <div className="card flush">{group.map((row) => <Row key={row.runId} row={row} />)}</div>
      </section>
    ) : null;
  });

  return (
    <RoleShell profile={profile} title="Readiness reports">
      <div className="mx mx-report-list">
        <nav aria-label="Filter reports" className="mx-chips">
          <Link aria-current={chosen === null ? "true" : undefined} href={hrefFor(null, 1)}>All {rows.length}</Link>
          {stages.map((stage) => (
            <Link aria-current={chosen === stage ? "true" : undefined} href={hrefFor(stage, 1)} key={stage}>{stageLabel[stage]} {counts[stage]}</Link>
          ))}
        </nav>
        <CreateReportScope key={`${chosen ?? "all"}-${current}`}>
          {slice.length === 0 ? (
            <EmptyState art={<DeskDrawing />} description="A report appears here once a student has finished every round of an ARS process." title="No reports yet" />
          ) : slice.length > 15 ? (
            <ScrollPanel label="Readiness reports">{groups}</ScrollPanel>
          ) : groups}
        </CreateReportScope>
        <Pager href={(next) => hrefFor(chosen, next)} page={current} pageCount={pageCount} />
      </div>
    </RoleShell>
  );
}
