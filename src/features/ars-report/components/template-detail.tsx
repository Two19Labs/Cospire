import { Icon } from "@/features/auth/components/icon";
import { AdminSaveForm, RemoveModal } from "@/features/ars/components/admin-save-form";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";

import {
  addComponentAction,
  removeComponentAction,
  saveWeightagesAction,
  updateComponentRoundAction,
  updateTemplateAction,
} from "../actions/template-actions";
import {
  templateErrorMessages,
  templateNoticeMessages,
  type TemplateError,
  type TemplateNotice,
} from "../list-params";
import type { TemplateDetail } from "../queries/get-template";
import { Panel, PanelClose, PanelLink, ScrollPanel, SubmitButton, SummaryCard, SummaryCardGrid, Toast, WorkPopup } from "@/shared/ui";
import { WeightEditor } from "./weight-editor";

const templateFeedbackParams = ["templateNotice", "templateError"];

export function TemplateDetailScreen({
  error,
  panel,
  componentId,
  profile,
  template,
}: {
  error: TemplateError | null;
  notice: TemplateNotice | null;
  panel: string | undefined;
  componentId: number | null;
  profile: Profile;
  template: TemplateDetail;
}) {
  const remaining = Math.round((100 - template.weightageTotal) * 100) / 100;

  const selected = template.components.find((component) => component.id === componentId);
  const process = template.courseOptions.find((course) => course.id === template.courseId);

  return (
    <RoleShell
      actions={
        <PanelLink className="button button--primary" kind="work" name="add-component" title="Add a component">
          Add component
        </PanelLink>
      }
      back={{ href: "/admin/report-templates", label: "Report templates" }}
      profile={profile}
      title={template.name}
    >
      {error ? <p className="notice notice--error" role="alert">{templateErrorMessages[error]}</p> : null}
      <Toast messages={templateNoticeMessages} param="templateNotice" />

      <SummaryCardGrid>
        <SummaryCard
          icon={<Icon name="template" />}
          edit={{ panel: "settings", panelTitle: "Template settings" }}
          title="Template settings"
          lines={[
            template.isActive ? "Active" : "Draft",
            process?.title ?? (template.courseId === null ? "Any process" : "Linked process"),
            `${template.readinessTags.length} readiness tags · ${template.overallLevels.length} overall levels`,
          ]}
        />
        <SummaryCard
          icon={<Icon name="target" />}
          edit={template.components.length ? { panel: "weights", kind: "work", panelTitle: "Edit weights" } : undefined}
          title="Weights"
          lines={[`${template.weightageTotal}% assigned`, `${template.components.length} components`]}
        />
      </SummaryCardGrid>

      {template.components.length === 0 ? (
        <section className="panel">
          <p className="panel-empty">No component yet. Add the first component to define what the report assesses.</p>
        </section>
      ) : (
        <>
          <section className="panel" id="components">
            <div className="panel__header">
              <div>
                <h2 className="titled"><Icon name="grid" />Components</h2>
                <p className="muted">
                  Each component carries a score out of ten and a weightage. The overall score is
                  calculated from these — a mentor never types a total.
                </p>
              </div>
              <p className={template.weightageTotal === 100 ? "pill moss" : "pill honey"}>
                {template.weightageTotal}% of 100{template.weightageTotal === 100 ? " · ready to use" : ""}
              </p>
            </div>

            {template.weightageTotal !== 100 ? (
              <p className="notice notice--warn">
                {remaining > 0
                  ? `${remaining}% still to allocate. A report cannot be released until the components total exactly 100.`
                  : `${Math.abs(remaining)}% over. Lower a component below before adding another.`}
              </p>
            ) : null}

            <ScrollPanel height="max(12rem, calc(100dvh - 420px))" label="Template components">
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">Component</th>
                      <th scope="col">Round</th>
                      <th scope="col">Sub-metrics</th>
                      <th scope="col">Blocks</th>
                      <th scope="col"><span className="visually-hidden">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {template.components.map((component) => (
                      <tr key={component.id}>
                        <td>
                          <strong>{component.title}</strong>
                          <p className="muted">{component.weightagePct}%</p>
                        </td>
                        <td>
                          <p>{component.roundName ?? "No round"}</p>
                          <PanelLink className="button button--secondary button--compact" extra={{ component: component.id }} name="link-round" title="Link a round">
                            Edit link
                          </PanelLink>
                        </td>
                        <td>
                          <span className="muted">{component.metricLabel}: </span>
                          {component.metricNames.length === 0
                            ? <span className="muted">none</span>
                            : component.metricNames.join(", ")}
                          <p className="muted">
                            {component.metricHasScores ? "scored" : "not scored"}
                            {component.metricHasNotes ? ", with notes" : ", no notes"}
                          </p>
                        </td>
                        <td className="muted">
                          {[
                            component.usesStrengths ? "Strengths" : null,
                            component.usesDevelopmentAreas ? "Development areas" : null,
                            component.usesActionPlan ? "Action plan" : null,
                          ].filter(Boolean).join(", ") || "None"}
                        </td>
                        <td>
                          <PanelLink className="button button--danger button--compact" extra={{ component: component.id }} kind="modal" name="remove-component" title="Remove this component?">
                            Remove
                          </PanelLink>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ScrollPanel>
          </section>
        </>
      )}

      <WorkPopup current={panel} drop={templateFeedbackParams} name="weights" title="Edit weights">
        <AdminSaveForm action={saveWeightagesAction} errors={templateErrorMessages} messages={templateNoticeMessages} className="stack-form">
            <input name="templateId" type="hidden" value={template.id} />
            <div className="admin-template__save">
              <SubmitButton pendingLabel="Saving…" variant="primary">Save</SubmitButton>
            </div>
            {/* Remount when the saved set changes (add, remove, save): the editor keeps its own slider state. */}
            <WeightEditor components={template.components} key={template.components.map((c) => `${c.id}:${c.weightagePct}`).join("|")} />
          </AdminSaveForm>
      </WorkPopup>

      <Panel current={panel} drop={["component", ...templateFeedbackParams]} name="link-round" title="Link a round">
        {selected ? (
          <AdminSaveForm action={updateComponentRoundAction} errors={templateErrorMessages} messages={templateNoticeMessages} className="stack-form">
            <input name="componentId" type="hidden" value={selected.id} />
            <input name="templateId" type="hidden" value={template.id} />
            <label className="field">
              <span className="field__label">Round for {selected.title}</span>
              <select defaultValue={selected.roundId ?? ""} name="roundId">
                <option value="">No round</option>
                {template.roundOptions.map((round) => <option key={round.id} value={round.id}>{round.name}</option>)}
              </select>
            </label>
            <SubmitButton variant="primary" pendingLabel="Linking…">Save link</SubmitButton>
          </AdminSaveForm>
        ) : <PanelClose>Back to components</PanelClose>}
      </Panel>

      <RemoveModal action={removeComponentAction} errors={templateErrorMessages} messages={templateNoticeMessages} current={panel} drop={["component", ...templateFeedbackParams]} name="remove-component" title="Remove this component?">
          {selected ? (
            <>
              <p>{selected.title}</p>
              <input name="componentId" type="hidden" value={selected.id} />
              <input name="templateId" type="hidden" value={template.id} />
              <div className="form-actions">
                <SubmitButton variant="danger" pendingLabel="Removing…">Remove component</SubmitButton>
                <PanelClose>Cancel</PanelClose>
              </div>
            </>
          ) : <PanelClose>Back to components</PanelClose>}
      </RemoveModal>

      <Panel current={panel} drop={templateFeedbackParams} name="settings" title="Template settings">
        <p className="muted">Enter readiness tags and levels one per line, or comma separated.</p>
        <AdminSaveForm action={updateTemplateAction} errors={templateErrorMessages} messages={templateNoticeMessages} className="stack-form">
          <input name="templateId" type="hidden" value={template.id} />

          <label htmlFor="name">Name</label>
          <input defaultValue={template.name} id="name" maxLength={120} name="name" required type="text" />

          <label htmlFor="courseId">ARS process</label>
          <select defaultValue={template.courseId ?? ""} id="courseId" name="courseId">
            <option value="">Any process</option>
            {template.courseOptions.map((course) => (
              <option key={course.id} value={course.id}>{course.title}</option>
            ))}
          </select>

          <label htmlFor="readinessTags">Readiness tags (per component)</label>
          <textarea
            defaultValue={template.readinessTags.join("\n")}
            id="readinessTags"
            name="readinessTags"
            rows={3}
          />

          <label htmlFor="overallLevels">Overall readiness levels (whole report)</label>
          <textarea
            defaultValue={template.overallLevels.join("\n")}
            id="overallLevels"
            name="overallLevels"
            rows={3}
          />

          <label className="choice" htmlFor="isActive">
            <input
              defaultChecked={template.isActive}
              id="isActive"
              name="isActive"
              type="checkbox"
            />
            <span>Active — mentors may start reports from this template</span>
          </label>

          <SubmitButton variant="primary" pendingLabel="Saving…">Save template</SubmitButton>
        </AdminSaveForm>
      </Panel>

      <WorkPopup current={panel} drop={templateFeedbackParams} name="add-component" title="Add a component">
        <AdminSaveForm action={addComponentAction} errors={templateErrorMessages} messages={templateNoticeMessages} className="stack-form">
          <input name="templateId" type="hidden" value={template.id} />

          <label htmlFor="title">Title</label>
          <input id="title" maxLength={120} name="title" placeholder="Video Essay" required type="text" />

          <label htmlFor="weightagePct">Weightage %</label>
          <input
            id="weightagePct"
            inputMode="decimal"
            name="weightagePct"
            placeholder={remaining > 0 ? String(remaining) : "20"}
            required
            type="text"
          />

          <label htmlFor="roundId">Round (optional)</label>
          <select defaultValue="" id="roundId" name="roundId">
            <option value="">No round — assessed without a submission</option>
            {template.roundOptions.map((round) => (
              <option key={round.id} value={round.id}>{round.name}</option>
            ))}
          </select>

          <label htmlFor="metricLabel">Sub-metric column heading</label>
          <input
            defaultValue="Metric"
            id="metricLabel"
            maxLength={40}
            name="metricLabel"
            type="text"
          />

          <label htmlFor="metricNames">Sub-metrics, one per line</label>
          <textarea
            id="metricNames"
            name="metricNames"
            placeholder={"Originality\nCommunication\nDelivery"}
            rows={4}
          />

          <label className="choice" htmlFor="metricHasScores">
            <input defaultChecked id="metricHasScores" name="metricHasScores" type="checkbox" />
            <span>Each sub-metric is scored</span>
          </label>
          <label className="choice" htmlFor="metricHasNotes">
            <input defaultChecked id="metricHasNotes" name="metricHasNotes" type="checkbox" />
            <span>Each sub-metric takes a written note</span>
          </label>
          <label className="choice" htmlFor="usesStrengths">
            <input defaultChecked id="usesStrengths" name="usesStrengths" type="checkbox" />
            <span>Strengths</span>
          </label>
          <label className="choice" htmlFor="usesDevelopmentAreas">
            <input defaultChecked id="usesDevelopmentAreas" name="usesDevelopmentAreas" type="checkbox" />
            <span>Development areas</span>
          </label>
          <label className="choice" htmlFor="usesActionPlan">
            <input defaultChecked id="usesActionPlan" name="usesActionPlan" type="checkbox" />
            <span>Action plan</span>
          </label>

          <SubmitButton variant="primary" pendingLabel="Adding…">Add component</SubmitButton>
        </AdminSaveForm>
      </WorkPopup>
    </RoleShell>
  );
}
