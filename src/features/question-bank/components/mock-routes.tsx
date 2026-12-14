import { requireRole } from "@/features/auth/guards";
import type { MockAccessStudent } from "@/features/test-engine/queries/list-mock-access";
import type { MockAttemptRow } from "@/features/test-engine/queries/mock-attempts";

import { parseMockPage } from "../mock-form";
import { getMock, listMocks, listPickerQuestions, listSelectedQuestions } from "../queries/mock-builder";
import { MockEditor } from "./mock-editor";
import { MocksScreen } from "./mocks-screen";

export async function MocksRoute({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const profile = await requireRole("admin");
  const params = await searchParams;
  const mocks = await listMocks(parseMockPage(params.page));
  return <MocksScreen mocks={mocks.rows} page={mocks.page} pageCount={mocks.pageCount} profile={profile} />;
}
export async function NewMockRoute({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const profile = await requireRole("admin"); const params = await searchParams;
  return <MockEditor error={typeof params.error === "string" ? params.error : undefined} picker={await listPickerQuestions(parseMockPage(params.page))} profile={profile} step={typeof params.step === "string" ? params.step : undefined} value={null} />;
}
// `students` and `attempts` are already running when this is called, so they
// are read alongside the mock rather than after it.
export async function EditMockRoute({ access, attempts, mockId, searchParams, students }: { access?: string; attempts: Promise<MockAttemptRow[]>; mockId: number; searchParams: Promise<Record<string, string | string[] | undefined>>; students: Promise<MockAccessStudent[]> }) {
  const profile = await requireRole("admin"); const params = await searchParams;
  const [value, studentRows, attemptRows] = await Promise.all([getMock(mockId), students, attempts]);
  // The mock's own questions, in paper order, archived rows included so each can
  // be unticked here. The rest of the bank only on `?add=1` (owner, 2026-10-20):
  // a mock built from a paper should show that paper, not every question.
  const ids = value.sections.flatMap((section) => section.questionIds);
  const adding = params.add === "1";
  const [selected, picker] = await Promise.all([
    listSelectedQuestions(ids),
    adding ? listPickerQuestions(parseMockPage(params.page), ids) : Promise.resolve(null),
  ]);
  const inMock = [...selected].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  return <MockEditor access={access} attempts={attemptRows} error={typeof params.error === "string" ? params.error : undefined} inMock={inMock} notice={typeof params.notice === "string" ? params.notice : undefined} picker={picker} profile={profile} step={typeof params.step === "string" ? params.step : undefined} students={studentRows} value={value} />;
}
