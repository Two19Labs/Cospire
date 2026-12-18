"use client";

import { PanelClose, SubmitButton } from "@/shared/ui";

import type { ReportComponentView, ReportView } from "../queries/get-report";
import { ReportActionForm } from "./report-action-form";

export function ReportPartForm({ component, reportId, tags }: {
  component: ReportComponentView;
  reportId: number;
  tags: string[];
}) {
  return (
    <ReportActionForm operation="save">
      {(value) => (
        <>
          <input name="reportId" type="hidden" value={reportId} />
          <input name="templateComponentId" type="hidden" value={component.templateComponentId} />
          <div className="field-row">
            <label className="field"><span className="field__label">Score out of 10</span><input className="input" data-field="score" data-part={component.templateComponentId} defaultValue={value("score", component.score)} max="10" min="0" name="score" required step="0.1" type="number" /></label>
            <label className="field"><span className="field__label">Readiness</span><select className="input" data-field="tag" data-part={component.templateComponentId} defaultValue={value("readinessTag", component.readinessTag)} name="readinessTag" required><option disabled value="">Choose</option>{tags.map((tag) => <option key={tag}>{tag}</option>)}</select></label>
          </div>
          {component.metricNames.map((name, index) => {
            const saved = (component.metrics[index] ?? {}) as Record<string, unknown>;
            return (
              <fieldset className="metric-row" key={`${name}-${index}`}>
                <legend>{component.metricLabel}: {name}</legend>
                <div className="field-row">
                  {component.metricHasScores ? <label className="field"><span className="field__label">Score</span><input className="input" defaultValue={value(`metricScore_${index}`, typeof saved.score === "number" ? saved.score : "")} max="10" min="0" name={`metricScore_${index}`} step="0.1" type="number" /></label> : null}
                  {component.metricHasNotes ? <label className="field"><span className="field__label">Observation</span><textarea className="input" defaultValue={value(`metricNote_${index}`, typeof saved.note === "string" ? saved.note : "")} name={`metricNote_${index}`} rows={2} /></label> : null}
                </div>
              </fieldset>
            );
          })}
          {component.usesStrengths ? <label className="field"><span className="field__label">Strengths</span><textarea className="input" defaultValue={value("strengths", component.strengths)} name="strengths" rows={3} /></label> : null}
          {component.usesDevelopmentAreas ? <label className="field"><span className="field__label">Development areas</span><textarea className="input" defaultValue={value("developmentAreas", component.developmentAreas)} name="developmentAreas" rows={3} /></label> : null}
          {component.usesActionPlan ? <label className="field"><span className="field__label">Action plan</span><textarea className="input" defaultValue={value("actionPlan", component.actionPlan)} name="actionPlan" rows={3} /></label> : null}
          <div className="field-row">
            <label className="field"><span className="field__label">Timeline</span><input className="input" defaultValue={value("timeline", component.timeline)} name="timeline" /></label>
            <label className="field"><span className="field__label">Next step</span><input className="input" defaultValue={value("nextStep", component.nextStep)} name="nextStep" /></label>
          </div>
          <div><SubmitButton variant="primary" pendingLabel="Saving…">Save this part</SubmitButton></div>
        </>
      )}
    </ReportActionForm>
  );
}

export function ReleaseReportForm({ first, report }: { first: string; report: Pick<ReportView, "closingNote" | "id" | "overallLevel" | "overallLevels"> }) {
  return (
    <ReportActionForm operation="release">
      {(value) => (
        <>
          <input name="reportId" type="hidden" value={report.id} />
          <label className="field"><span className="field__label">Overall level</span><select className="input" defaultValue={value("overallLevel", report.overallLevel)} name="overallLevel" required><option disabled value="">Choose</option>{report.overallLevels.map((level) => <option key={level}>{level}</option>)}</select></label>
          <label className="field"><span className="field__label">Closing note to {first}</span><textarea className="input" defaultValue={value("closingNote", report.closingNote)} name="closingNote" rows={4} /></label>
          <div className="mx-editor__confirm">
            <SubmitButton pendingLabel="Releasing…">Release</SubmitButton>
            <PanelClose className="button button--ghost">Not yet</PanelClose>
          </div>
        </>
      )}
    </ReportActionForm>
  );
}
