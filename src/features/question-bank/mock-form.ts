import { normaliseTitle } from "@/shared/utils/normalise-title";

export const mockPageSize = 50;
export const maxMockSections = 10;
export const maxEditableMockSections = 20;
// The id of the builder's save form. Its fields sit in several step panes that
// are not inside the form element, so each names it with `form=`.
export const mockFormId = "mock-form";
// The settings form: on New mock and on the mock page.
export const mockSettingsFormId = "mock-settings";
export const maxMockMessage = 4000;

export function parsePositiveInteger(value: FormDataEntryValue | null, maximum: number): number | null {
  if (typeof value !== "string" || !/^\d+$/.test(value.trim())) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= maximum ? parsed : null;
}

// Form slot -> position in the saved section list. They are the same only when
// every slot above is filled: leave "Section 1" blank and fill "Section 2", and
// slot 1 becomes the mock's first section. Mapping by position instead filed
// questions into the wrong section, or refused the save outright.
export function mapSectionSlots(filledSlots: number[]): Map<number, number> {
  return new Map(filledSlots.map((slot, position) => [slot, position]));
}

// The section slot a question's dropdown posts: 0-based, and only a slot the
// form actually renders. Absent, blank or malformed returns null, which the
// caller turns into a refusal rather than a default.
export function parseSectionSlot(value: FormDataEntryValue | null, limit = maxMockSections): number | null {
  if (typeof value !== "string" || !/^\d+$/.test(value.trim())) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 && parsed < limit ? parsed : null;
}

// Marks per correct answer: blank is null (keep each question's own marks), a
// number in (0, 100] with at most two decimals is that number, anything else is
// undefined so the caller can refuse it rather than guess.
export function parseMarks(value: FormDataEntryValue | null): number | null | undefined {
  if (value === null || (typeof value === "string" && value.trim() === "")) return null;
  if (typeof value !== "string" || !/^\d{1,3}(?:\.\d{1,2})?$/.test(value.trim())) return undefined;
  const parsed = Number(value.trim());
  return parsed > 0 && parsed <= 100 ? parsed : undefined;
}

// Mock titles and mock section titles only -- never the instructions.
export function normaliseMockText(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? normaliseTitle(value) : "";
}

export function parseMockPage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d+$/.test(raw)) return 1;
  return Math.max(1, Number(raw));
}

// The display order of the section slots (step 2's drag handles), posted as
// `sectionOrder=2,0,1`. Each slot keeps its own field names, so a question's
// `questionSection_<id>` still names its slot and travels with it; only the
// order the slots are read in changes. Absent or blank is slot order (no
// script). Anything else must be distinct valid slots, or it is refused (null)
// rather than half-applied. Slots it leaves out follow, in slot order.
export function parseSectionOrder(value: FormDataEntryValue | null, limit = maxMockSections): number[] | null {
  const all = Array.from({ length: limit }, (_, slot) => slot);
  if (value === null || (typeof value === "string" && value.trim() === "")) return all;
  if (typeof value !== "string") return null;
  const listed = value.split(",").map((part) => parseSectionSlot(part.trim(), limit));
  if (listed.some((slot) => slot === null) || new Set(listed).size !== listed.length) return null;
  const order = listed as number[];
  return [...order, ...all.filter((slot) => !order.includes(slot))];
}

// The questions ticked in step 3, carried through a search or a page change as
// `pick=42.0,57.2` (question id . section slot), so a tick on a question the
// new page does not show is not lost. Absent is null: nothing carried, use the
// saved mock. Malformed entries are dropped -- this only seeds checkboxes; the
// save validates every id it is sent. Capped so a URL cannot ask for the bank.
export const maxPicks = 500;

export function parsePicks(value: string | string[] | undefined): Map<number, number> | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === undefined) return null;
  const picks = new Map<number, number>();
  for (const part of raw.split(",").slice(0, maxPicks)) {
    const match = part.trim().match(/^(\d{1,16})\.(\d{1,2})$/);
    if (!match) continue;
    const id = Number(match[1]);
    const slot = parseSectionSlot(match[2], maxEditableMockSections);
    if (Number.isSafeInteger(id) && id > 0 && slot !== null) picks.set(id, slot);
  }
  return picks;
}

export function formatPicks(picks: Iterable<[number, number]>): string {
  return [...picks].map(([id, slot]) => `${id}.${slot}`).join(",");
}

// A step-3 URL: the bank search, section chip and page, plus what is ticked.
export function pickerHref(base: string, state: { adding: boolean; panel?: string; search: string; sectionId: number | null; page: number; picks?: string }): string {
  const params = new URLSearchParams();
  if (state.adding) params.set("add", "1");
  if (state.search) params.set("q", state.search);
  if (state.sectionId) params.set("section", String(state.sectionId));
  if (state.page > 1) params.set("page", String(state.page));
  if (state.picks !== undefined) params.set("pick", state.picks);
  if (state.panel) params.set("panel", state.panel);
  else params.set("step", "questions");
  return `${base}?${params.toString()}`;
}

// The two states a mock can be in, as v9's chips name them. Anything else is
// "all", so a crafted `?status=` can never narrow the list to nothing.
export type MockStatusFilter = "published" | "draft";

export function parseMockStatus(value: string | string[] | undefined): MockStatusFilter | null {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "published" || raw === "draft" ? raw : null;
}

// Same neutralisation as the question-bank search: PostgREST reads commas,
// parentheses, backslashes and quotes inside a filter as syntax, and `%` is a
// wildcard.
export function sanitizeMockSearch(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return (raw ?? "")
    .replace(/[,()\\"%]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

export function buildMocksHref({
  page,
  search,
  status,
}: {
  page: number;
  search: string;
  status: MockStatusFilter | null;
}): string {
  const params = new URLSearchParams();
  if (search) params.set("q", search);
  if (status) params.set("status", status);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/admin/mocks?${query}` : "/admin/mocks";
}
