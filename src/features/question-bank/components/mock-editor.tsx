import Link from "next/link";

import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { DeleteLink } from "@/features/delete/components/delete-link";
import { MockAttemptsPanel } from "@/features/test-engine/components/mock-attempts-panel";
import type { MockAttemptRow } from "@/features/test-engine/queries/mock-attempts";
import type { MockAccessStudent } from "@/features/test-engine/queries/list-mock-access";
import { Panel, PanelLink, ScrollPanel, SummaryCard, SummaryCardGrid, Toast, WorkPopup } from "@/shared/ui";

import { saveMockPartAction } from "../actions/mock-actions";
import type { MockEditorValue, PickerQuestion } from "../queries/mock-builder";
import { formatQuestionId } from "../question-id";
import { MockAccessForm, MockSaveForm, MockStatusForm, MockTimingFields, PreviewLink } from "./mock-editor-actions";
import { mockErrors, mockNotices } from "../mock-messages";
import { MockSettingsFields } from "./mock-settings-fields";
import { QuestionPicker, type PickerBank, type PickerGroup, type PickerRow } from "./question-picker";

const buildErrors: Record<string, string> = {
  "built-link-failed": "The mock was built, but linking it to the ARS round failed. Link it from the round's page.",
  "built-grant-failed": "The mock was built, but granting access failed. Use the Access card to grant access.",
};

function toRow(question: PickerQuestion, selected: boolean, slot: number): PickerRow {
  const ref = formatQuestionId(question.id);
  const body = question.body.replace(/\s+/g, " ").trim();
  const kind = question.type === "di_stimulus" ? `DI set (${question.childCount} questions)` : `${question.marks} marks`;
  return {
    id: question.id, ref, title: body.length > 100 ? `${body.slice(0, 97)}…` : body, selected, slot,
    locked: !question.selectable && !selected,
    meta: [ref, question.sectionName, question.topic, question.difficulty, kind, question.unselectableReason].filter(Boolean).join(" · "),
  };
}

export function MockQuestionSelection({ bank, value, inMock, picked, picks }: {
  bank: (PickerBank & { rows: PickerQuestion[] }) | null;
  value: MockEditorValue;
  inMock: PickerQuestion[];
  picked: PickerQuestion[];
  picks: Map<number, number> | null;
}) {
  const selectedSection = new Map<number, number>();
  value.sections.forEach((section, index) => section.questionIds.forEach((id) => selectedSection.set(id, index)));
  const groups: PickerGroup[] = [{
    empty: "No questions in this mock yet.",
    heading: "Questions in this mock",
    rows: inMock.map((question) => toRow(question, picks ? picks.has(question.id) : true, picks?.get(question.id) ?? selectedSection.get(question.id) ?? 0)),
  }];
  if (picked.length) {
    groups.push({ heading: "Selected from earlier searches", rows: picked.map((question) => toRow(question, true, picks?.get(question.id) ?? 0)) });
  }
  if (bank) {
    groups.push({
      empty: "No other active questions match.",
      heading: "Question bank",
      rows: bank.rows.map((question) => toRow(question, false, picks?.get(question.id) ?? 0)),
    });
  }

  return (
    <>
      <QuestionPicker bank={bank} groups={groups} sectionTitles={value.sections.map((section) => section.title)} />
      <MockSaveForm
        action={saveMockPartAction.bind(null, "questions", value.id)}
        cancel={<PanelLink className="button button--secondary" extra={{ q: "" }} kind="work" name="questions" title="Questions">Back to questions</PanelLink>}
        formId="mock-form"
        returnToQuestions
      >
        <input name="sectionVersion" type="hidden" value={value.sections.map((section) => section.id).join(",")} />
      </MockSaveForm>
    </>
  );
}

export function MockEditor({ access, attempts, editingQuestion, panel, profile, value, students, notice, error, questions, selection, unansweredCount = 0 }: {
  access?: string;
  attempts: MockAttemptRow[];
  editingQuestion: boolean;
  panel?: string;
  profile: Profile;
  value: MockEditorValue;
  students: MockAccessStudent[];
  notice?: string;
  error?: string;
  questions?: React.ReactNode;
  selection?: React.ReactNode;
  unansweredCount?: number;
}) {
  const published = value.status === "published";
  const topicTest = value.isTopicTest;
  const locked = attempts.length > 0;
  const sectional = value.sections.some((section) => section.durationMinutes !== null);
  const answerable = value.sections.reduce((count, section) => count + section.answerableCount, 0);
  const sets = value.sections.reduce((count, section) => count + section.setCount, 0);
  const granted = students.filter((student) => student.granted).length;
  const marks = value.sections[0]?.marks;
  const allSameMarks = value.sections.length > 0 && value.sections.every((section) => section.marks === marks);
  const marking = allSameMarks ? (marks != null ? `+${marks}` : "Per question") : "Marks vary";
  const paper = `${answerable} question${answerable === 1 ? "" : "s"}${sets ? ` (${sets} DI set${sets === 1 ? "" : "s"})` : ""} in ${value.sections.length} section${value.sections.length === 1 ? "" : "s"}`;
  const unansweredWarning = unansweredCount > 0
    ? `${unansweredCount} question${unansweredCount === 1 ? "" : "s"} need${unansweredCount === 1 ? "s" : ""} an answer`
    : undefined;
  const editorParams = ["q", "edit", "pick", "add", "section", "page", "step", "access", "notice"];

  return (
    <RoleShell
      actions={<><PreviewLink id={value.id} />{topicTest ? null : <MockStatusForm locked={locked} mockId={value.id} published={published} />}</>}
      back={
        topicTest
          ? value.moduleId === null
            ? { href: "/admin/modules", label: "Modules" }
            : { href: `/admin/modules/${value.moduleId}`, label: "Module" }
          : { href: "/admin/mocks", label: "Mock tests" }
      }
      description={
        topicTest
          ? "Published · students in its course can take it"
          : published
            ? "Published · students with access can see it"
            : "Draft · hidden from students until you publish"
      }
      heading={value.title}
      profile={profile}
      title={topicTest ? "Edit topic test" : "Edit mock"}
    >
      <Toast messages={mockNotices} />
      <Toast messages={mockNotices} param="access" />
      {error && mockErrors[error] ? <p className="notice notice--error" role="alert">{mockErrors[error]}</p> : null}
      {notice && buildErrors[notice] ? <p className="notice notice--error" role="alert">{buildErrors[notice]}</p> : null}
      {access === "failed" ? <p className="notice notice--error" role="alert">{mockErrors["access-failed"]}</p> : null}
      {locked ? <p className="notice">Students have started taking this mock. Its settings, timing and question selection are fixed.</p> : null}

      <SummaryCardGrid>
        <SummaryCard title="Settings" lines={[
          topicTest
            ? `${value.maxAttempts} attempt${value.maxAttempts === 1 ? "" : "s"} allowed`
            : `${value.durationMinutes} min · ${value.maxAttempts} attempt${value.maxAttempts === 1 ? "" : "s"}`,
          `${marking} · ${Number(value.negativeMarking) ? `−${Number(value.negativeMarking)} per wrong answer` : "No penalty"}`,
        ]} edit={locked ? undefined : { panel: "settings" }} />
        <SummaryCard title={topicTest ? "Timer" : "Section timing"} lines={
          topicTest
            ? ["No timer shown", "One section"]
            : [
                sectional ? "Timer per section" : "One overall timer",
                sectional ? value.sections.map((section) => `${section.title} ${section.durationMinutes} min`).join(" · ") : null,
              ]
        } edit={topicTest || locked ? undefined : { panel: "timing" }} />
        <SummaryCard title="Questions" lines={[paper]} warning={unansweredWarning} edit={{ panel: "questions", kind: "work", label: locked ? "View" : "Edit" }} />
        <SummaryCard title="Access" lines={[granted ? `${granted} student${granted === 1 ? "" : "s"} with access` : "Not granted"]} edit={{ panel: "access" }} />
      </SummaryCardGrid>

      <Panel current={locked ? undefined : panel} name="settings" title="Settings">
        <MockSaveForm action={saveMockPartAction.bind(null, "settings", value.id)}>
          <MockSettingsFields sectional={sectional} topicTest={topicTest} value={value} />
        </MockSaveForm>
      </Panel>
      {topicTest ? null : (
        <Panel current={locked ? undefined : panel} name="timing" title="Section timing">
          <MockTimingFields action={saveMockPartAction.bind(null, "timing", value.id)} value={value} />
        </Panel>
      )}
      <Panel current={panel} drop={["access", "notice"]} name="access" title="Access">
        <MockAccessForm mockId={value.id} students={students} />
      </Panel>
      <WorkPopup current={panel} drop={editorParams} name="questions" title={editingQuestion ? "Edit question" : "Questions"}>
        {questions}
        {!locked && !editingQuestion ? (
          <div className="toolbar">
            <PanelLink className="button button--secondary" extra={{ add: 1, q: "" }} kind="work" name="select-questions" title="Select questions">
              Add from bank or change selection
            </PanelLink>
            {topicTest ? (
              <Link className="button button--secondary" href="/admin/questions/new" rel="noopener" target="_blank">
                Write a new question
              </Link>
            ) : null}
          </div>
        ) : null}
      </WorkPopup>
      <WorkPopup current={locked ? undefined : panel} drop={editorParams} name="select-questions" title="Select questions">
        {selection}
      </WorkPopup>

      {attempts.length > 15 ? (
        <ScrollPanel height="min(52vh, 36rem)" label="Mock attempts"><MockAttemptsPanel attempts={attempts} /></ScrollPanel>
      ) : <MockAttemptsPanel attempts={attempts} />}
      <div className="toolbar">
        <DeleteLink id={value.id} type="mock" />
      </div>
    </RoleShell>
  );
}
