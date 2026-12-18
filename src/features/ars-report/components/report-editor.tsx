import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";

import type { ReportComponentView, ReportView } from "../queries/get-report";
import { PanelClose, PanelLink, SubmitButton, WorkPopup } from "@/shared/ui";
import { ScrollPanel } from "@/shared/ui/scroll-panel";
import { SummaryCard } from "@/shared/ui/summary-card";

import { ReportActionForm } from "./report-action-form";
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
  return (
    <RoleShell
      actions={
        released ? (
          <span className="pill moss">Released</span>
        ) : (
          <>
            <span className={`pill ${saved ? "moss" : "muted"}`}>
              {saved ? <Icon name="check" /> : null}
              {saved ? "Draft saved" : "Draft"}
            </span>
            <PanelLink className="button button--primary" kind="work" name="release" title="Release this report">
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
        <div className="mx-editor">
          <ScrollPanel label="Report parts">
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
                    <SummaryCard edit={released ? undefined : { kind: "work", panel: name }} lines={lines} title={component.title} />
                    {!released ? (
                      <WorkPopup current={panel} name={name} title={component.title}>
                        <div className="mx-editor">
                          <ReportActionForm className="stack-form" operation="save">
                            <input name="reportId" type="hidden" value={report.id} />
                            <input name="templateComponentId" type="hidden" value={component.templateComponentId} />
                            <div className="field-row">
                              <label className="field"><span className="field__label">Score out of 10</span><input className="input" data-field="score" data-part={component.templateComponentId} defaultValue={component.score ?? ""} max="10" min="0" name="score" required step="0.1" type="number" /></label>
                              <label className="field"><span className="field__label">Readiness</span><select className="input" data-field="tag" data-part={component.templateComponentId} defaultValue={component.readinessTag ?? ""} name="readinessTag" required><option disabled value="">Choose</option>{report.readinessTags.map((tag) => <option key={tag}>{tag}</option>)}</select></label>
                            </div>
                            {component.metricNames.map((name, index) => {
                              const saved = (component.metrics[index] ?? {}) as Record<string, unknown>;
                              return (
                                <fieldset className="metric-row" key={`${name}-${index}`}>
                                  <legend>{component.metricLabel}: {name}</legend>
                                  <div className="field-row">
                                    {component.metricHasScores ? <label className="field"><span className="field__label">Score</span><input className="input" defaultValue={typeof saved.score === "number" ? saved.score : ""} max="10" min="0" name={`metricScore_${index}`} step="0.1" type="number" /></label> : null}
                                    {component.metricHasNotes ? <label className="field"><span className="field__label">Observation</span><textarea className="input" defaultValue={typeof saved.note === "string" ? saved.note : ""} name={`metricNote_${index}`} rows={2} /></label> : null}
                                  </div>
                                </fieldset>
                              );
                            })}
                            {component.usesStrengths ? <label className="field"><span className="field__label">Strengths</span><textarea className="input" defaultValue={component.strengths ?? ""} name="strengths" rows={3} /></label> : null}
                            {component.usesDevelopmentAreas ? <label className="field"><span className="field__label">Development areas</span><textarea className="input" defaultValue={component.developmentAreas ?? ""} name="developmentAreas" rows={3} /></label> : null}
                            {component.usesActionPlan ? <label className="field"><span className="field__label">Action plan</span><textarea className="input" defaultValue={component.actionPlan ?? ""} name="actionPlan" rows={3} /></label> : null}
                            <div className="field-row">
                              <label className="field"><span className="field__label">Timeline</span><input className="input" defaultValue={component.timeline ?? ""} name="timeline" /></label>
                              <label className="field"><span className="field__label">Next step</span><input className="input" defaultValue={component.nextStep ?? ""} name="nextStep" /></label>
                            </div>
                            <div><SubmitButton variant="primary" pendingLabel="Saving…">Save this part</SubmitButton></div>
                          </ReportActionForm>
                          {preview}
                        </div>
                      </WorkPopup>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </ScrollPanel>

          {preview}
        </div>
        {!released ? (
          <WorkPopup current={panel} name="release" title="Release this report">
            <p className="muted">{first} sees it straight away. You can&apos;t edit it after release.</p>
            <ReportActionForm className="stack-form" operation="release">
              <input name="reportId" type="hidden" value={report.id} />
              <label className="field"><span className="field__label">Overall level</span><select className="input" defaultValue={report.overallLevel ?? ""} name="overallLevel" required><option disabled value="">Choose</option>{report.overallLevels.map((level) => <option key={level}>{level}</option>)}</select></label>
              <label className="field"><span className="field__label">Closing note to {first}</span><textarea className="input" defaultValue={report.closingNote ?? ""} name="closingNote" rows={4} /></label>
              <div className="mx-editor__confirm">
                <SubmitButton pendingLabel="Releasing…">Release</SubmitButton>
                <PanelClose className="button button--ghost">Not yet</PanelClose>
              </div>
            </ReportActionForm>
          </WorkPopup>
        ) : null}
      </div>
    </RoleShell>
  );
}
