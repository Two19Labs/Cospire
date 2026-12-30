import Link from "next/link";
import { redirect } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import type { MockAccessStudent } from "@/features/test-engine/queries/list-mock-access";
import type { MockAttemptRow } from "@/features/test-engine/queries/mock-attempts";
import { ExamCard, ExamFrame } from "@/features/test-engine/components/exam-frame";
import { ExamSitting } from "@/features/test-engine/components/exam-sitting";
import { Panel } from "@/shared/ui";

import { saveMockAction } from "../actions/mock-actions";
import { saveMockQuestionAction } from "../actions/question-actions";
import { parseId, parseQuestionFilters } from "../list-params";
import { mockSettingsFormId, parseMockPage, parseMockStatus, parsePicks, sanitizeMockSearch } from "../mock-form";
import { getQuestion } from "../queries/get-question";
import { listSections, listTopics } from "../queries/list-sections";
import { getMock, getMockMessage, listMocks, listPickerQuestions, listSelectedQuestions, type MockEditorValue } from "../queries/mock-builder";
import { countMockUnanswered, getMockPreviewPaper, listMockViewerSections, mockQuestionNeedsRescoreWarning } from "../queries/mock-viewer";
import { MockDocumentImport } from "./mock-document-import";
import { MockEditor, MockQuestionSelection } from "./mock-editor";
import { MockSaveForm } from "./mock-editor-actions";
import { MockQuestionEdit } from "./mock-question-edit";
import { MockSettingsFields } from "./mock-settings-fields";
import { PaperImportHost } from "./paper-import-host";
import { MocksScreen } from "./mocks-screen";
import { QuestionViewer } from "./question-viewer";

type Params = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export async function MocksRoute({ searchParams }: { searchParams: Promise<Params> }) {
  const profile = await requireRole("admin");
  const params = await searchParams;
  const search = sanitizeMockSearch(params.q);
  const status = parseMockStatus(params.status);
  const mocks = await listMocks({ page: parseMockPage(params.page), search, status });

  return (
    <MocksScreen counts={mocks.counts} mocks={mocks.rows} page={mocks.page} pageCount={mocks.pageCount} profile={profile} search={search} status={status}>
      <Panel current={params.panel} name="new-mock" title="New mock">
        <MockSaveForm action={saveMockAction} formId={mockSettingsFormId} label="Create mock"><MockSettingsFields /></MockSaveForm>
      </Panel>
      <PaperImportHost
        mode="mock"
        orgId={profile.orgId}
        params={{ batch: first(params.batch), panel: first(params.panel), round: first(params.round) }}
      />
      <MockDocumentImport current={params.panel} />
    </MocksScreen>
  );
}

async function readBank(params: Params, exclude: number[]) {
  const filters = parseQuestionFilters({ q: first(params.q), section: first(params.section) });
  const [found, sections] = await Promise.all([listPickerQuestions(parseMockPage(params.page), exclude, filters), listSections()]);
  return { ...found, search: filters.search, sectionId: filters.sectionId, sections: sections.map(({ id, name }) => ({ id, name })) };
}

async function PaperViewer({ params, rescoreWarning = false, value }: {
  params: Params;
  rescoreWarning?: boolean;
  value: MockEditorValue;
}) {
  const sections = await listMockViewerSections(value);
  return (
    <QuestionViewer
      editPanel="questions"
      rescoreWarning={rescoreWarning}
      sections={sections}
      selected={parseId(first(params.q)) ?? undefined}
    />
  );
}

async function PaperQuestionEditor({ cancelHref, editId, params, value }: {
  cancelHref?: string;
  editId: number;
  params: Params;
  value: MockEditorValue;
}) {
  const [question, sections, topics, rescore, profile] = await Promise.all([
    getQuestion(editId), listSections(), listTopics(), mockQuestionNeedsRescoreWarning(editId), requireRole("admin"),
  ]);
  if (!question) return <p className="panel-empty">This question is unavailable.</p>;
  return (
    <>
      {rescore ? <p className="notice">This question is in a published mock with attempts. Changing the answer rescores those attempts.</p> : null}
      <MockQuestionEdit
        action={saveMockQuestionAction.bind(null, value.id, editId)}
        cancelHref={cancelHref}
        key={question.id}
        orgId={profile.orgId}
        question={question}
        sections={sections}
        selected={parseId(first(params.q)) ?? editId}
        topics={topics}
      />
    </>
  );
}

function editablePaperQuestion(params: Params, value: MockEditorValue): number | null {
  const id = parseId(first(params.edit));
  return id !== null && value.sections.some((section) => section.paperIds.includes(id)) ? id : null;
}

export async function EditMockRoute({ access, attempts, mockId, searchParams, students }: {
  access?: string;
  attempts: Promise<MockAttemptRow[]>;
  mockId: number;
  searchParams: Promise<Params>;
  students: Promise<MockAccessStudent[]>;
}) {
  const profile = await requireRole("admin");
  const [params, value] = await Promise.all([searchParams, getMock(mockId)]);
  // The settings and timing side panels are now one form on the page itself.
  if (params.panel === "settings" || params.panel === "timing") redirect(`/admin/mocks/${mockId}#settings`);
  const [studentRows, attemptRows, unansweredCount, message] = await Promise.all([students, attempts, countMockUnanswered(value), getMockMessage(mockId)]);
  const panel = first(params.panel) ?? (access || params.notice === "built-grant-failed" ? "access" : undefined);
  const base = `/admin/mocks/${mockId}`;

  const editId = panel === "questions" ? editablePaperQuestion(params, value) : null;
  let selection;
  if (panel === "select-questions" && attemptRows.length === 0) {
    const ids = value.sections.flatMap((section) => section.questionIds);
    const picks = parsePicks(params.pick);
    const pickedIds = [...(picks?.keys() ?? [])].filter((id) => !ids.includes(id));
    const [selected, picked, bank] = await Promise.all([
      listSelectedQuestions(ids),
      listSelectedQuestions(pickedIds),
      readBank(params, [...ids, ...pickedIds]),
    ]);
    const inMock = [...selected].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
    selection = <MockQuestionSelection bank={{ ...bank, base, adding: true, panel }} inMock={inMock} picked={picked} picks={picks} value={value} />;
  }

  const rescoreWarning = value.status === "published" && attemptRows.length > 0;
  const cancelHref = editId !== null ? `${base}?panel=questions&q=${parseId(first(params.q)) ?? editId}` : undefined;

  return (
    <MockEditor
      access={access} attempts={attemptRows} error={first(params.error)} notice={first(params.notice)}
      editingQuestion={editId !== null} message={message} panel={panel} profile={profile} students={studentRows} unansweredCount={unansweredCount}
      value={value} selection={selection}
      questions={panel === "questions" ? (
        editId === null
          ? <PaperViewer params={params} rescoreWarning={rescoreWarning} value={value} />
          : <PaperQuestionEditor cancelHref={cancelHref} editId={editId} params={params} value={value} />
      ) : undefined}
    />
  );
}

// The student's own exam screen, with nothing to save to: there is no attempt,
// and `preview` stops every save and submit.
export async function MockPreviewRoute({ mockId, searchParams }: { mockId: number; searchParams: Promise<Params> }) {
  const profile = await requireRole("admin");
  const [params, value] = await Promise.all([searchParams, getMock(mockId)]);
  const paper = await getMockPreviewPaper(value);
  const backHref = `/admin/mocks/${mockId}`;

  if (paper.questions.length === 0) {
    return (
      <ExamFrame title={value.title}>
        <ExamCard eyebrow="Preview">
          <h2>No questions to preview</h2>
          <Link className="button button--secondary" href={backHref}>Back to mock</Link>
        </ExamCard>
      </ExamFrame>
    );
  }

  return (
    <ExamSitting
      {...paper}
      attemptId={0}
      deadline=""
      error={null}
      following={null}
      hideTimer={value.isTopicTest}
      name={profile.name}
      negative={{ marks: Number(value.negativeMarking), types: value.negativeMarkingTypes }}
      phone={false}
      preview={{ backHref, minutes: value.durationMinutes }}
      proctored={false}
      saved={{}}
      sectionTitle={null}
      serverNow=""
      startNumber={parseId(first(params.q)) ?? 1}
      title={value.title}
    />
  );
}
