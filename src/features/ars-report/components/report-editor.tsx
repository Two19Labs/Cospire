import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";

import type { ReportComponentView, ReportView } from "../queries/get-report";
import { SavedLayerExit } from "@/features/ars/components/saved-layer-exit";
import { Panel, PanelLink, WorkPopup } from "@/shared/ui";
import { ScrollPanel } from "@/shared/ui/scroll-panel";
import { SummaryCard } from "@/shared/ui/summary-card";

import { ReleaseReportForm, ReportPartForm } from "./report-fields";
import { ReportPreview } from "./report-preview";

function MetricValues({ component }: { component: ReportComponentView }) {
  return component.metrics.map((metric, index) => {
    const value = metric as Record<string, unknown>;
    const name = typeof value.name === "string" ? value.name : `Metric ${index + 1}`;
    return (
      <p key={`${name}-${index}`}>
        <strong>{name}:</strong>{" "}
        {typeof value.score === "number" ? `${value.score}/10` : "—"}
        {typeof value.note === "string" && value.note ? ` · ${value.note}` : ""}
      </p>
    );
  });
}

// v9 m-report: the parts on the left, what the student will see on the right
// (redrawn as you type). Each part saves on its own. "Release to <student>"
// opens the release form to collect the overall level and closing note.
export function ReportEditor({ panel, profile, report }: { panel?: string; profile: Profile; report: ReportView }) {
  const released = report.status === "released";
  const saved = report.components.some((component) => component.id !== null);
  const first = report.studentName.split(" ")[0];
  const preview = (
    <ReportPreview
      first={first}
      key={`${panel ?? ""}-${report.status}`}
      level={report.overallLevel}
      parts={report.components.map((component) => ({
        id: component.templateComponentId,
        score: component.score,
        tag: component.readinessTag,
        title: component.title,
        weight: component.weightagePct,
      }))}
    />
  );
  const parts = (
    <div className="stack">
      {report.components.map((component) => {
        const name = `part-${component.templateComponentId}`;
        const lines = [
          <span key="weight">Weight {component.weightagePct}%</span>,
          <span key="score">Score {component.score === null ? "—" : `${component.score}/10`}</span>,
          <span key="readiness">Readiness {component.readinessTag ?? "—"}</span>,
          released ? (
            <div className="report-copy" key="details">
              <MetricValues component={component} />
              <p><strong>Strengths:</strong> {component.strengths ?? "—"}</p>
              <p><strong>Development areas:</strong> {component.developmentAreas ?? "—"}</p>
              <p><strong>Action plan:</strong> {component.actionPlan ?? "—"}</p>
              <p><strong>Timeline:</strong> {component.timeline ?? "—"}</p>
              <p><strong>Next step:</strong> {component.nextStep ?? "—"}</p>
            </div>
          ) : null,
        ];
        return (
          <div key={component.templateComponentId}>
            <SummaryCard icon={<Icon name="report" />} edit={released ? undefined : { kind: "work", panel: name }} lines={lines} title={component.title} />
            {!released ? (
              <WorkPopup current={panel} name={name} title={component.title}>
                <div className="mx-editor">
                  <ReportPartForm component={component} reportId={report.id} tags={report.readinessTags} />
                  {preview}
                </div>
              </WorkPopup>
            ) : null}
          </div>
        );
      })}
    </div>
  );
  return (
    <RoleShell
      actions={
        released ? (
          <span className="pill moss" id="report-released" tabIndex={-1}>Released</span>
        ) : (
          <>
            <span className={`pill ${saved ? "moss" : "muted"}`}>
              {saved ? <Icon name="check" /> : null}
              {saved ? "Draft saved" : "Draft"}
            </span>
            <PanelLink className="button button--primary" name="release" title="Release this report">
              Release to {first}
            </PanelLink>
          </>
        )
      }
      back={{ href: "/mentor/reports", label: "Readiness reports" }}
      description={`${report.templateName} · ${report.components.length} ${report.components.length === 1 ? "part" : "parts"} · the overall score is worked out from the weights`}
      heading={`${report.studentName}: ARS report`}
      profile={profile}
      title={`${report.studentName} · ARS report`}
    >
      <div className="mx">
        <SavedLayerExit complete={released && panel === "release"} focusId="report-released" message={`Report released to ${first}`} />
        <div className="mx-editor">
          {report.components.length > 15 ? <ScrollPanel label="Report parts">{parts}</ScrollPanel> : parts}

          {preview}
        </div>
        {!released ? (
          <Panel current={panel} name="release" title="Release this report">
            <p className="muted">{first} sees it straight away. You can&apos;t edit it after release.</p>
            <ReleaseReportForm first={first} report={report} />
          </Panel>
        ) : null}
      </div>
    </RoleShell>
  );
}
