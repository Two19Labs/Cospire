import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";

import {
  releaseReportAction,
  saveReportComponentAction,
} from "../actions/report-actions";
import type { ReportComponentView, ReportView } from "../queries/get-report";
import { SubmitButton } from "@/shared/ui";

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

const notices: Record<string, string> = {
  released: "Report released to the student.",
  saved: "Part saved.",
};

const errors: Record<string, string> = {
  "invalid-component": "Give a score from 0 to 10 and choose a readiness level.",
  "release-failed": "The report could not be released. Please try again.",
  "save-failed": "That part could not be saved. Please try again.",
};

// v9 m-report: the parts on the left, what the student will see on the right.
// Each part saves on its own, as before; the preview is drawn from what is
// saved, so it moves when a part is saved rather than as you type.
export function ReportEditor({ error, notice, profile, report }: { error?: string; notice?: string; profile: Profile; report: ReportView }) {
  const released = report.status === "released";
  const first = report.studentName.split(" ")[0];
  return (
    <RoleShell
      actions={<span className={`pill ${released ? "moss" : "sky"}`}>{released ? "Released" : "Draft"}</span>}
      back={{ href: "/mentor/reports", label: "Readiness reports" }}
      description={`${report.templateName} · ${report.components.length} ${report.components.length === 1 ? "part" : "parts"} · the overall score is worked out from the weights`}
      heading={`${report.studentName}: ARS report`}
      profile={profile}
      title={`${report.studentName} · ARS report`}
    >
      <div className="mx">
        {notice && notices[notice] ? <p className="notice notice--success" role="status">{notices[notice]}</p> : null}
        {error && errors[error] ? <p className="notice notice--error" role="alert">{errors[error]}</p> : null}
        <div className="mx-editor">
          <div className="stack">
            {report.components.map((component) => (
              <section className="card" key={component.templateComponentId}>
                <div className="mx-editor__head">
                  <h2>{component.title}</h2>
                  <span className="k">Weight {component.weightagePct}%</span>
                </div>
                {released ? (
                  <div className="report-copy">
                    <p><strong>Score:</strong> {component.score ?? "—"}/10</p>
                    <p><strong>Readiness:</strong> {component.readinessTag ?? "—"}</p>
                    <MetricValues component={component} />
                    <p><strong>Strengths:</strong> {component.strengths ?? "—"}</p>
                    <p><strong>Development areas:</strong> {component.developmentAreas ?? "—"}</p>
                    <p><strong>Action plan:</strong> {component.actionPlan ?? "—"}</p>
                    <p><strong>Timeline:</strong> {component.timeline ?? "—"}</p>
                    <p><strong>Next step:</strong> {component.nextStep ?? "—"}</p>
                  </div>
                ) : (
                  <form action={saveReportComponentAction} className="stack-form">
                    <input name="reportId" type="hidden" value={report.id} />
                    <input name="templateComponentId" type="hidden" value={component.templateComponentId} />
                    <div className="field-row">
                      <label className="field"><span className="field__label">Score out of 10</span><input className="input" defaultValue={component.score ?? ""} max="10" min="0" name="score" required step="0.1" type="number" /></label>
                      <label className="field"><span className="field__label">Readiness</span><select className="input" defaultValue={component.readinessTag ?? ""} name="readinessTag" required><option disabled value="">Choose</option>{report.readinessTags.map((tag) => <option key={tag}>{tag}</option>)}</select></label>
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
                  </form>
                )}
              </section>
            ))}

            {!released ? (
              <section className="card" id="release">
                <h2>Closing note to {first}</h2>
                <p className="muted">{first} sees the report as soon as you release it, and you cannot edit it afterwards.</p>
                <form action={releaseReportAction} className="stack-form">
                  <input name="reportId" type="hidden" value={report.id} />
                  <label className="field"><span className="field__label">Overall level</span><select className="input" defaultValue={report.overallLevel ?? ""} name="overallLevel" required><option disabled value="">Choose</option>{report.overallLevels.map((level) => <option key={level}>{level}</option>)}</select></label>
                  <label className="field"><span className="field__label">Closing note</span><textarea className="input" defaultValue={report.closingNote ?? ""} name="closingNote" rows={5} /></label>
                  <div><SubmitButton variant="primary" pendingLabel="Releasing…">Release to {first}</SubmitButton></div>
                </form>
              </section>
            ) : null}
          </div>

          <aside className="mx-editor__preview">
            <p className="k">What {first} will see</p>
            <div className="card">
              <div className="mx-editor__score">
                <p className="num">{report.overallScore ?? "—"}</p>
                <div>
                  <p className="muted">out of 100</p>
                  {report.overallLevel ? <span className="pill moss">{report.overallLevel}</span> : null}
                </div>
              </div>
              <div className="mx-editor__bars">
                {report.components.map((component) => (
                  <div className="row" key={component.templateComponentId}>
                    <span className="mx-editor__name">{component.title}</span>
                    <span className="bar"><i style={{ width: `${Math.max(0, Math.min(10, component.score ?? 0)) * 10}%` }} /></span>
                    <b>{component.score ?? "—"}</b>
                    {component.readinessTag ? <span className="pill">{component.readinessTag}</span> : null}
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </RoleShell>
  );
}
