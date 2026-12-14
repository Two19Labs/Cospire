import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { DeleteLink } from "@/features/delete/components/delete-link";
import { MockAccessPanel } from "@/features/test-engine/components/mock-access-panel";
import { MockAttemptsPanel } from "@/features/test-engine/components/mock-attempts-panel";
import type { MockAccessStudent } from "@/features/test-engine/queries/list-mock-access";
import type { MockAttemptRow } from "@/features/test-engine/queries/mock-attempts";
import { SubmitButton, Tabs, Toast } from "@/shared/ui";

import { saveMockAction, setMockStatusAction } from "../actions/mock-actions";
import { maxMockSections, mockFormId } from "../mock-form";
import type { MockEditorValue, PickerQuestion } from "../queries/mock-builder";
import { formatQuestionId } from "../question-id";
import { RevealInvalid, StepLink } from "./mock-steps";
import { PendingOverlay } from "./pending-overlay";
import { QuestionPicker, type PickerGroup, type PickerRow } from "./question-picker";
import { SectionSlots, type SectionSlot } from "./section-slots";

const errors: Record<string, string> = {
  duration: "Section durations must add up exactly to the full mock duration.",
  marks: "Marks must be a number above 0 and at most 100, or left blank.",
  failed: "The mock could not be saved.", invalid: "Check the mock settings.",
  archived: "A selected question has been archived. Untick it below, then save again.",
  questions: "One or more selected questions are unavailable.",
  "section-missing": "Every selected question needs a section that still exists. Check the section dropdowns.",
  sections: "Every named section needs a valid duration.", structure: "The database refused that mock structure.",
  attempted: "Students have already sat this mock, so it can no longer be changed. Build a new mock instead.",
  // D41. Returning a sat mock to a draft would hide those students' own
  // results, so the database refuses it.
  "unpublish-attempted": "Students have already sat this mock, so it cannot go back to a draft — that would hide their results. It stays published.",
  "status-failed": "The mock's draft state could not be changed.",
};

// Success only: these are toasts. The two build failures stay on the page.
const toasts: Record<string, string> = {
  saved: "Mock saved.",
  published: "Published. Granted students can see this mock now.",
  drafted: "Back to a draft. Students can no longer see this mock.",
  built: "Mock built from the paper. Check the settings, then it is ready.",
  "built-linked": "Mock built from the paper and linked to its ARS round. Check the settings, then it is ready.",
};
const accessToasts: Record<string, string> = {
  granted: "Student added. They can now start this mock.",
  revoked: "Student removed.",
};
const buildErrors: Record<string, string> = {
  "built-link-failed": "The mock was built, but linking it to the ARS round failed. Link it from the round's own page.",
  "built-grant-failed": "The mock was built, but granting it to the students failed. Grant them from the Access step.",
};

// v9's four steps. The keys are what `?step=` carries.
const steps = [
  { key: "settings", label: "Settings" },
  { key: "timing", label: "Sections and timing" },
  { key: "questions", label: "Questions" },
  { key: "access", label: "Access" },
] as const;

// The step where each refusal is put right, so a failed save lands there.
const errorStep: Record<string, string> = {
  invalid: "settings", marks: "settings",
  duration: "timing", sections: "timing", structure: "timing",
  questions: "questions", archived: "questions", "section-missing": "questions",
};

function excerpt(body: string): string {
  const value = body.replace(/\s+/g, " ").trim();
  return value.length > 100 ? `${value.slice(0, 97)}…` : value;
}

// A row that cannot be selected -- archived, or a DI set with no sub-questions
// -- still renders, unticked and locked when it was never in the mock, and
// tickable-off when it was. Hiding it was what left an archived question posted
// invisibly on every save.
function toRow(question: PickerQuestion, selected: boolean, slot: number): PickerRow {
  const ref = formatQuestionId(question.id);
  const kind = question.type === "di_stimulus" ? `DI set (${question.childCount} questions)` : `${question.marks} marks`;
  return {
    id: question.id, ref, title: excerpt(question.body), selected, slot,
    locked: !question.selectable && !selected,
    meta: [ref, question.sectionName, question.topic, question.difficulty, kind, question.unselectableReason].filter(Boolean).join(" · "),
  };
}

// One step: its body in a card, and v9's Back and Next under it.
function Step({ children, index }: { children: React.ReactNode; index: number }) {
  const previous = steps[index - 1];
  const next = steps[index + 1];
  return (
    <div className="card mock-card" data-step={steps[index].key}>
      {children}
      <div className="mock-card__nav">
        {previous ? <StepLink className="button button--ghost" to={previous.key}>Back</StepLink> : <span />}
        {next ? <StepLink className="button button--primary" to={next.key}>Next: {next.label}<Icon name="arrow" /></StepLink> : null}
      </div>
    </div>
  );
}

// The mock builder (v9 a-mock): four steps in one card, a summary beside it,
// and the attempts underneath. The steps are the shared Tabs, so switching is
// instant. Every field of steps 1 to 3 sits in its pane and names the save form
// (which lives in the page header, beside "Save draft") with `form=`, so one
// Save posts the whole paper whichever step is open. The Access step is its own
// forms and cannot be inside that one. Every field name is unchanged: the save
// action and the verify harnesses read them by name.
export function MockEditor({ profile, value, picker, inMock = [], picked = [], picks = null, error, notice, access, step, students, attempts }: {
  profile: Profile; value: MockEditorValue | null;
  // The bank to add from; null while it is folded away (an existing mock without `?add=1`).
  picker: { rows: PickerQuestion[]; page: number; pageCount: number; search: string; sectionId: number | null; sections: Array<{ id: number; name: string }> } | null;
  // Every question already in the mock, in paper order.
  inMock?: PickerQuestion[];
  // Ticked before the last search or page change and not otherwise listed.
  picked?: PickerQuestion[];
  // `?pick=`: what was ticked, question id -> section slot. Null: the saved mock.
  picks?: Map<number, number> | null;
  error?: string; notice?: string;
  // The `?access=` outcome of the last grant or removal.
  access?: string;
  // The `?step=` asked for.
  step?: string;
  // Who may sit this mock, and who has sat it. Only an existing mock has either.
  students?: MockAccessStudent[]; attempts?: MockAttemptRow[];
}) {
  const existingSections = value?.sections ?? [];
  // Sections exist under either timing (2026-10-19); only minutes make it sectional.
  const sectional = existingSections.some((section) => section.durationMinutes !== null);
  // One mock-wide value when every section agrees; a section that differs shows
  // its own number in its slot.
  const sectionMarks = existingSections.map((section) => section.marks);
  const mockMarks = sectionMarks.length > 0 && sectionMarks.every((marks) => marks === sectionMarks[0]) ? sectionMarks[0] : null;
  const selectedSection = new Map<number, number>();
  existingSections.forEach((section, index) => section.questionIds.forEach((id) => selectedSection.set(id, index)));
  const base = value ? `/admin/mocks/${value.id}` : "/admin/mocks/new";
  const published = value?.status === "published";
  const sectionSlots: SectionSlot[] = Array.from({ length: maxMockSections }, (_, index) => {
    const section = existingSections[index];
    return {
      title: section?.title ?? "", minutes: section?.durationMinutes ?? null,
      marks: mockMarks === null ? section?.marks ?? null : null,
      questions: section ? section.questionIds.length : null,
    };
  });
  const granted = students?.filter((student) => student.granted).length ?? 0;
  const initialStep = steps.find((candidate) => candidate.key === step)?.key ?? (access || notice === "built-grant-failed" ? "access" : (error && errorStep[error]) || "settings");

  const questionGroups: PickerGroup[] = [];
  if (value) {
    questionGroups.push({
      empty: "No questions in this mock yet.",
      hint: "The questions in this mock. Untick one to take it out. Archived questions stay listed so they can be removed.",
      rows: inMock.map((question) => toRow(question, picks ? picks.has(question.id) : true, picks?.get(question.id) ?? selectedSection.get(question.id) ?? 0)),
    });
  }
  if (picked.length > 0) {
    questionGroups.push({
      heading: "Ticked from other searches",
      hint: "Kept from the searches and pages you looked at before. They are added when you save.",
      rows: picked.map((question) => toRow(question, true, picks?.get(question.id) ?? 0)),
    });
  }
  if (picker) {
    questionGroups.push({
      empty: picker.search || picker.sectionId ? "No other active question in the bank matches." : "No more active questions on this page.",
      heading: value ? "Add from the question bank" : undefined,
      hint: value ? "Active questions not already in this mock. Selecting a DI set adds its passage and every sub-question." : "Only active questions are offered. Selecting a DI set adds its passage and every sub-question.",
      rows: picker.rows.map((question) => toRow(question, false, 0)),
    });
  }

  const glance: Array<[string, string]> = [
    ["Duration", value ? `${value.durationMinutes} min` : "—"],
    ["Timing", value ? (sectional ? "A timer per section" : "One timer") : "—"],
    ["Questions", value ? String(selectedSection.size) : "—"],
    ["Marking", value ? `${mockMarks === null ? "Per question" : `+${mockMarks}`}, ${Number(value.negativeMarking) > 0 ? `minus ${Number(value.negativeMarking)}` : "no penalty"}` : "—"],
    ["Attempts", value ? String(value.maxAttempts) : "—"],
    ["Proctoring", value ? (value.proctoringEnabled ? "On" : "Off") : "—"],
    ["Phones", value ? (value.allowMobile ? "Allowed, unproctored" : "Not allowed") : "—"],
    ["Students", value && students ? `${granted} of ${students.length}` : "—"],
  ];

  const panes: Record<(typeof steps)[number]["key"], React.ReactNode> = {
    settings: (
      <Step index={0}>
        <div className="mock-frm">
          <label className="field"><span className="field__label">Title</span><input className="input" defaultValue={value?.title} form={mockFormId} maxLength={160} name="title" required /></label>
          <div className="mock-f2">
            <label className="field"><span className="field__label">Duration (minutes)</span><input className="input" defaultValue={value?.durationMinutes ?? 120} form={mockFormId} min={1} max={1440} name="durationMinutes" required type="number" /></label>
            <label className="field"><span className="field__label">Attempts allowed</span><input className="input" defaultValue={value?.maxAttempts ?? 1} form={mockFormId} min={1} max={100} name="maxAttempts" required type="number" /></label>
            <label className="field"><span className="field__label">Marks per correct</span><input className="input" defaultValue={mockMarks ?? ""} form={mockFormId} min={0.01} max={100} name="marks" placeholder="Each question's own" step="0.01" type="number" /><span className="field__hint">Applies to every section. Leave blank to use each question&apos;s own marks.</span></label>
            <label className="field"><span className="field__label">Penalty per wrong</span><input className="input" defaultValue={value?.negativeMarking ?? "0"} form={mockFormId} min={0} max={100} name="negativeMarking" step="0.01" required type="number" /></label>
          </div>
          <div className="field">
            <span className="field__label">Penalty applies to</span>
            <div className="mock-toggles">
              {[["mcq", "Single-correct MCQ"], ["mcq_multi", "Multiple-correct MCQ"], ["numerical", "Numerical"]].map(([type, label]) => (
                <label className="mock-toggle" key={type}><input defaultChecked={value ? value.negativeMarkingTypes.includes(type) : type !== "numerical"} form={mockFormId} name={`negative_${type}`} type="checkbox" />{label}</label>
              ))}
            </div>
          </div>
          <label className="field"><span className="field__label">Instructions</span><textarea className="input input--area" defaultValue={value?.instructions} form={mockFormId} maxLength={20000} name="instructions" rows={4} /></label>
          <div className="field">
            <div className="mock-toggles">
              <label className="mock-toggle"><input defaultChecked={value?.proctoringEnabled ?? true} form={mockFormId} name="proctoringEnabled" type="checkbox" />Proctoring on</label>
              <label className="mock-toggle"><input defaultChecked={value?.allowMobile ?? true} form={mockFormId} name="allowMobile" type="checkbox" />Allow phones</label>
            </div>
            <span className="field__hint">Proctoring warns and logs leaving the test; it never submits an attempt on its own. Phone attempts are always unproctored.</span>
          </div>
        </div>
      </Step>
    ),
    timing: (
      <Step index={1}>
        <div className="mock-frm mock-timing">
          <div className="mock-radios">
            <label className="mock-opt"><input defaultChecked={!sectional} form={mockFormId} name="timingMode" type="radio" value="overall" />One timer, move freely</label>
            <label className="mock-opt"><input defaultChecked={sectional} form={mockFormId} name="timingMode" type="radio" value="sectional" />A timer per section</label>
          </div>
          <p className="field__hint">With one timer, students move freely between sections and minutes are ignored. With a timer per section, every section needs minutes adding up to the full duration, and each is sat in order. Leave every title blank for one unsectioned paper.</p>
          <SectionSlots initial={existingSections.length} slots={sectionSlots} />
        </div>
      </Step>
    ),
    questions: (
      <Step index={2}>
        <QuestionPicker bank={picker ? { ...picker, base, adding: value !== null } : null} groups={questionGroups} />
        {picker ? null : (
          <div className="toolbar">
            <Link className="button button--secondary" href={`${base}?add=1&step=questions`}>Add questions from the question bank</Link>
            <span className="field__hint">Save first: this opens the bank and leaves unsaved changes behind.</span>
          </div>
        )}
      </Step>
    ),
    access: (
      <Step index={3}>
        {value && students ? <MockAccessPanel access={access} mockId={value.id} students={students} /> : <p className="panel-empty">Save the mock first. Then you can choose which students may sit it.</p>}
      </Step>
    ),
  };

  return (
    <RoleShell
      actions={
        <>
          {/* The save form lives here, beside its button; the fields of steps 1
              to 3 name it with `form=`. */}
          <form action={saveMockAction} id={mockFormId}>
            {value ? <input name="mockId" type="hidden" value={value.id} /> : null}
            <SubmitButton pendingLabel="Saving…" variant="ghost">{published ? "Save changes" : "Save draft"}</SubmitButton>
            <PendingOverlay label="Saving the mock…" detail="Every section and question is written in one go. Keep this tab open." />
          </form>
          {/* D41. Its own form: publishing is one field and must not carry, or be
              blocked by, the whole paper. A draft is invisible to students
              everywhere -- the database decides that, not this screen. */}
          {value ? (
            <form action={setMockStatusAction}>
              <input name="mockId" type="hidden" value={value.id} />
              <input name="status" type="hidden" value={published ? "draft" : "published"} />
              <SubmitButton pendingLabel={published ? "Returning to draft…" : "Publishing…"} variant={published ? "secondary" : "primary"}>
                {published ? "Return to draft" : "Publish"}
              </SubmitButton>
            </form>
          ) : null}
        </>
      }
      back={{ href: "/admin/mocks", label: "Mock tests" }}
      description={published ? "Published · students with access can see it" : "Draft · hidden from students until you publish"}
      heading={value ? value.title : "Build a mock test"}
      profile={profile}
      title={value ? "Edit mock" : "New mock"}
    >
      <Toast messages={toasts} />
      <Toast messages={accessToasts} param="access" />
      <RevealInvalid />
      {error && errors[error] ? <p className="notice notice--error" role="alert">{errors[error]}</p> : null}
      {notice && buildErrors[notice] ? <p className="notice notice--error" role="alert">{buildErrors[notice]}</p> : null}

      <div className="mock-wiz" id="mock-wiz">
        <Tabs
          initial={initialStep}
          label="Builder steps"
          param="step"
          tabs={steps.map((candidate, index) => ({
            content: panes[candidate.key],
            key: candidate.key,
            label: <><b><span>{index + 1}</span><Icon name="check" /></b>{candidate.label}</>,
          }))}
        />

        <aside className="card mock-glance">
          <p className="k">At a glance</p>
          {glance.map(([label, text]) => (
            <div className="row" key={label}><span className="grow">{label}</span><b>{text}</b></div>
          ))}
          <p className="field__hint">As last saved.</p>
          {/* D42: deleting a mock takes its attempts and their results with
              it. Three deliberate steps start with this link. */}
          {value ? <div className="mock-glance__danger"><DeleteLink id={value.id} type="mock" /></div> : null}
        </aside>
      </div>

      {value && attempts ? <MockAttemptsPanel attempts={attempts} /> : null}
    </RoleShell>
  );
}
