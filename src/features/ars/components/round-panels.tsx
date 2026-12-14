import { Panel, SubmitButton } from "@/shared/ui";

import {
  addFieldAction,
  addPageAction,
  addSectionAction,
  editFieldAction,
  removePageAction,
  removeSectionAction,
  renamePageAction,
  renameSectionAction,
  setPageSubtitleAction,
} from "../actions/builder-actions";
import { allFields, typesNeedingOptions, type FormSpec } from "../form-schema";

// The drawers of the round builder (v9 `App.drawer`). Each opens from
// `?panel=<name>`, posts the builder's own Server Action and closes because the
// action redirects to the bare builder URL (and the page toasts). A refused edit
// redirects back to the same drawer, and the sentence shows inside it.

export const typeLabels: Record<string, string> = {
  short_text: "Short text",
  long_text: "Long answer",
  select: "Dropdown",
  radio: "Multiple choice",
  single_choice: "Single choice",
  checkbox: "Checkbox",
  date: "Date",
  month_year: "Month and year",
  number: "Number",
  file: "File upload",
  score_list: "Score list (exam + score)",
};

export function Ids({ courseId, roundId }: { courseId: number; roundId: number }) {
  return (
    <>
      <input name="courseId" type="hidden" value={courseId} />
      <input name="roundId" type="hidden" value={roundId} />
    </>
  );
}

// The parameters these panels own, dropped from the URL when one closes.
const drop = ["step", "section", "field"];

// What a refused edit says, at the top of the drawer it came from.
function PanelError({ error }: { error: string | null }) {
  return error ? (
    <p className="notice notice--error" role="alert">
      {error}
    </p>
  ) : null;
}

interface RoundPanelsProps {
  courseId: number;
  // A refused edit's sentence (`?error=`); shown inside the drawer that is open.
  error: string | null;
  // The `?field=` (a question key) an "Edit" drawer was opened for.
  field: string | undefined;
  // The page's `?panel=`, and the `?step=` (a page key) and `?section=` (an
  // index in that page) it was opened for.
  panel: string | undefined;
  roundId: number;
  section: string | undefined;
  spec: FormSpec;
  step: string | undefined;
}

export function RoundPanels({ courseId, error, field, panel, roundId, section, spec, step }: RoundPanelsProps) {
  const page = spec.steps.find((entry) => entry.key === step) ?? null;
  const sectionIndex = section !== undefined && /^[0-9]{1,3}$/.test(section) ? Number.parseInt(section, 10) : null;
  const target = page && sectionIndex !== null ? (page.sections[sectionIndex] ?? null) : null;
  const edited = allFields(spec).find((entry) => entry.key === field) ?? null;

  return (
    <>
      <Panel current={panel} drop={drop} name="add-question" title="Add a question">
        <PanelError error={error} />
        {page && target && sectionIndex !== null ? (
          // `.builder__addq` and its two children are what globals.css reads to
          // show the options box and the word limit only for the types that
          // use them (`:has()`, no JavaScript).
          <form action={addFieldAction} className="stack-form builder__addq">
            <Ids courseId={courseId} roundId={roundId} />
            <input name="stepKey" type="hidden" value={page.key} />
            <input name="sectionIndex" type="hidden" value={sectionIndex} />

            <label className="field">
              <span className="field__label">Question</span>
              <input className="input" maxLength={200} name="label" placeholder="Full Name" required type="text" />
            </label>
            <label className="field">
              <span className="field__label">Type</span>
              <select className="input" defaultValue="short_text" name="type">
                {Object.entries(typeLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <div className="builder__options">
              <label className="field">
                <span className="field__label">Options, one per line</span>
                <textarea className="input input--area" name="options" placeholder={"Male\nFemale\nOther"} rows={3} />
              </label>
            </div>
            <div className="builder__wordlimit">
              <label className="field">
                <span className="field__label">Word limit</span>
                <input className="input" inputMode="numeric" name="wordLimit" placeholder="200" type="text" />
              </label>
            </div>
            <label className="field">
              <span className="field__label">
                Help text<span className="field__optional">Optional</span>
              </span>
              <input className="input" maxLength={300} name="helpText" type="text" />
            </label>
            <label className="choice">
              <input defaultChecked name="required" type="checkbox" />
              <span>Required</span>
            </label>
            <SubmitButton pendingLabel="Adding…">Add question</SubmitButton>
          </form>
        ) : (
          <p className="muted">That section no longer exists.</p>
        )}
      </Panel>

      <Panel current={panel} drop={drop} name="edit-question" title="Edit question">
        <PanelError error={error} />
        {edited ? (
          // Keyed by the question so a drawer reopened on another one starts from
          // its values, not the last one's.
          <form action={editFieldAction} className="stack-form" key={edited.key}>
            <Ids courseId={courseId} roundId={roundId} />
            <input name="fieldKey" type="hidden" value={edited.key} />

            <label className="field">
              <span className="field__label">Question</span>
              <input className="input" defaultValue={edited.label} maxLength={200} name="label" required type="text" />
              {/* Answers already given are stored under this question's key and
                  read by its type, so the type is shown, not offered. */}
              <span className="field__hint">Type: {typeLabels[edited.type] ?? edited.type}. It cannot change once the question exists.</span>
            </label>
            {typesNeedingOptions.includes(edited.type) ? (
              <label className="field">
                <span className="field__label">Options, one per line</span>
                <textarea className="input input--area" defaultValue={(edited.options ?? []).join("\n")} name="options" rows={4} />
              </label>
            ) : null}
            {edited.type === "long_text" ? (
              <label className="field">
                <span className="field__label">
                  Word limit<span className="field__optional">Optional</span>
                </span>
                <input className="input" defaultValue={edited.wordLimit ?? ""} inputMode="numeric" name="wordLimit" placeholder="200" type="text" />
              </label>
            ) : null}
            <label className="field">
              <span className="field__label">
                Help text<span className="field__optional">Optional</span>
              </span>
              <input className="input" defaultValue={edited.helpText ?? ""} maxLength={300} name="helpText" type="text" />
            </label>
            <label className="choice">
              <input defaultChecked={edited.required === true} name="required" type="checkbox" />
              <span>Required</span>
            </label>
            <SubmitButton pendingLabel="Saving…">Save question</SubmitButton>
          </form>
        ) : (
          <p className="muted">That question no longer exists.</p>
        )}
      </Panel>

      <Panel current={panel} drop={drop} name="page-settings" title="Page settings">
        <PanelError error={error} />
        {page ? (
          <div className="rb-settings">
            <form action={renamePageAction} className="stack-form">
              <Ids courseId={courseId} roundId={roundId} />
              <input name="stepKey" type="hidden" value={page.key} />
              <label className="field">
                <span className="field__label">Page name</span>
                <input className="input" defaultValue={page.title} maxLength={200} name="title" required type="text" />
              </label>
              <SubmitButton pendingLabel="Working…">Rename page</SubmitButton>
            </form>

            <form action={setPageSubtitleAction} className="stack-form">
              <Ids courseId={courseId} roundId={roundId} />
              <input name="stepKey" type="hidden" value={page.key} />
              <label className="field">
                <span className="field__label">Line beneath the heading</span>
                <input className="input" defaultValue={page.subtitle ?? ""} maxLength={300} name="subtitle" type="text" />
              </label>
              <SubmitButton pendingLabel="Saving…" variant="secondary">
                Save line
              </SubmitButton>
            </form>

            {page.sections.map((entry, index) => (
              <div className="rb-settings__group" key={`${page.key}-${index}`}>
                <p className="k">Section {index + 1}</p>
                <form action={renameSectionAction} className="stack-form">
                  <Ids courseId={courseId} roundId={roundId} />
                  <input name="stepKey" type="hidden" value={page.key} />
                  <input name="sectionIndex" type="hidden" value={index} />
                  <label className="field">
                    <span className="field__label">Section heading</span>
                    <input className="input" defaultValue={entry.title ?? ""} maxLength={200} name="title" type="text" />
                  </label>
                  <SubmitButton pendingLabel="Saving…" variant="secondary">
                    Save heading
                  </SubmitButton>
                </form>
                {page.sections.length > 1 ? (
                  <form action={removeSectionAction}>
                    <Ids courseId={courseId} roundId={roundId} />
                    <input name="stepKey" type="hidden" value={page.key} />
                    <input name="sectionIndex" type="hidden" value={index} />
                    <SubmitButton compact pendingLabel="Removing…" variant="danger">
                      Remove this section
                    </SubmitButton>
                  </form>
                ) : null}
              </div>
            ))}

            <form action={addSectionAction} className="stack-form">
              <Ids courseId={courseId} roundId={roundId} />
              <input name="stepKey" type="hidden" value={page.key} />
              <label className="field">
                <span className="field__label">New section heading</span>
                <input className="input" maxLength={200} name="title" placeholder="Parent / Guardian Details" type="text" />
              </label>
              <SubmitButton pendingLabel="Adding…" variant="secondary">
                Add section
              </SubmitButton>
            </form>

            {spec.steps.length > 1 ? (
              <form action={removePageAction} className="rb-settings__group">
                <Ids courseId={courseId} roundId={roundId} />
                <input name="stepKey" type="hidden" value={page.key} />
                <SubmitButton pendingLabel="Removing…" variant="danger">
                  Delete this page
                </SubmitButton>
              </form>
            ) : null}
          </div>
        ) : (
          <p className="muted">That page no longer exists.</p>
        )}
      </Panel>

      <Panel current={panel} drop={drop} name="add-page" title="Add a page">
        <PanelError error={error} />
        <form action={addPageAction} className="stack-form">
          <Ids courseId={courseId} roundId={roundId} />
          <label className="field">
            <span className="field__label">Page name</span>
            <input className="input" maxLength={200} name="title" placeholder="Academic Details" required type="text" />
          </label>
          <SubmitButton pendingLabel="Adding…">Add page</SubmitButton>
        </form>
      </Panel>
    </>
  );
}
