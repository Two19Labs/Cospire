import { requireRole } from "@/features/auth/guards";
import type { MockAccessStudent } from "@/features/test-engine/queries/list-mock-access";
import type { MockAttemptRow } from "@/features/test-engine/queries/mock-attempts";

import { parseQuestionFilters } from "../list-params";
import { parseMockPage, parseMockStatus, parsePicks, sanitizeMockSearch } from "../mock-form";
import { listSections } from "../queries/list-sections";
import { getMock, listMocks, listPickerQuestions, listSelectedQuestions } from "../queries/mock-builder";
import { MockEditor } from "./mock-editor";
import { MocksScreen } from "./mocks-screen";

export async function MocksRoute({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const profile = await requireRole("admin");
  const params = await searchParams;
  const search = sanitizeMockSearch(params.q);
  const status = parseMockStatus(params.status);
  const mocks = await listMocks({ page: parseMockPage(params.page), search, status });
  return <MocksScreen mocks={mocks.rows} page={mocks.page} pageCount={mocks.pageCount} profile={profile} search={search} status={status} />;
}
type Params = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

// Step 3's bank: the question list's own search parsing (`q`, `section`), the
// builder's page size, and the bank sections for the chips. `exclude` is every
// question already listed in another group.
async function readBank(params: Params, exclude: number[]) {
  const filters = parseQuestionFilters({ q: first(params.q), section: first(params.section) });
  const [found, sections] = await Promise.all([listPickerQuestions(parseMockPage(params.page), exclude, filters), listSections()]);
  return { ...found, search: filters.search, sectionId: filters.sectionId, sections: sections.map(({ id, name }) => ({ id, name })) };
}

export async function NewMockRoute({ searchParams }: { searchParams: Promise<Params> }) {
  const profile = await requireRole("admin"); const params = await searchParams;
  const picks = parsePicks(params.pick);
  const pickedIds = [...(picks?.keys() ?? [])];
  const [picker, picked] = await Promise.all([readBank(params, pickedIds), listSelectedQuestions(pickedIds)]);
  return <MockEditor error={first(params.error)} picked={picked} picker={picker} picks={picks} profile={profile} step={first(params.step)} value={null} />;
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
  const picks = parsePicks(params.pick);
  const pickedIds = [...(picks?.keys() ?? [])].filter((id) => !ids.includes(id));
  const [selected, picked, picker] = await Promise.all([
    listSelectedQuestions(ids),
    listSelectedQuestions(pickedIds),
    adding ? readBank(params, [...ids, ...pickedIds]) : Promise.resolve(null),
  ]);
  const inMock = [...selected].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  return <MockEditor access={access} attempts={attemptRows} error={typeof params.error === "string" ? params.error : undefined} inMock={inMock} notice={typeof params.notice === "string" ? params.notice : undefined} picked={picked} picker={picker} picks={picks} profile={profile} step={typeof params.step === "string" ? params.step : undefined} students={studentRows} value={value} />;
}
