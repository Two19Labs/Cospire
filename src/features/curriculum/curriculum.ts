import { normaliseTitle as tidyTitle } from "@/shared/utils/normalise-title";

// Pure rules for the curriculum builder and the student's programme page.
//
// Kept out of `queries/` and `actions/` because those are `server-only`, which
// makes them unreachable from a unit test.

export const buildableItemTypes = ["document", "test", "text", "video"] as const;
export type BuildableItemType = (typeof buildableItemTypes)[number];
export type CurriculumItemType = BuildableItemType;

export const itemTypeLabels: Record<CurriculumItemType, string> = {
  document: "Document",
  test: "Test",
  text: "Reading",
  video: "Video",
};

export function parseItemType(raw: unknown): BuildableItemType | null {
  return typeof raw === "string" && (buildableItemTypes as readonly string[]).includes(raw)
    ? (raw as BuildableItemType)
    : null;
}

export function parsePositiveId(raw: unknown): number | null {
  if (typeof raw !== "string" || !/^[0-9]{1,18}$/.test(raw)) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

export function parseDirection(raw: unknown): "up" | "down" | null {
  return raw === "up" || raw === "down" ? raw : null;
}

// Mirrors the database checks, so an admin gets a sentence rather than a 23514.
export function normaliseTitle(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const title = tidyTitle(raw);
  return title.length > 0 && title.length <= 200 ? title : null;
}

export function normaliseBody(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const body = raw.replace(/\r\n/g, "\n").trim();
  return body.length > 0 && body.length <= 20000 ? body : null;
}

export interface Ordered {
  id: number;
  sortOrder: number;
}

// Moves one entry a place up or down and returns the rows whose sort_order must
// change, renumbered 0..n-1 in the new order.
//
// Renumbering rather than swapping two values is what makes this safe without
// a transaction: if a write fails half way, ties break on id, the list is still
// a valid order, and the next move renumbers it cleanly. Swapping two equal
// values, by contrast, would do nothing for ever.
export function planMove(
  rows: Ordered[],
  id: number,
  direction: "up" | "down",
): Ordered[] {
  const ordered = [...rows].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  const index = ordered.findIndex((row) => row.id === id);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= ordered.length) return [];

  [ordered[index], ordered[target]] = [ordered[target], ordered[index]];

  return ordered
    .map((row, position) => ({ id: row.id, sortOrder: position }))
    .filter((row) => rows.find((original) => original.id === row.id)?.sortOrder !== row.sortOrder);
}

// The rows whose sort_order must change for the whole list to take the order
// of `ids`, renumbered 0..n-1. `ids` must be exactly the ids of `rows`, each
// once; anything else is null (a stale list, a tampered post) and nothing is
// written. Same write-safety argument as `planMove`.
export function planOrder(rows: Ordered[], ids: number[]): Ordered[] | null {
  if (ids.length !== rows.length || new Set(ids).size !== ids.length) return null;
  const known = new Map(rows.map((row) => [row.id, row.sortOrder]));
  if (!ids.every((id) => known.has(id))) return null;
  return ids
    .map((id, position) => ({ id, sortOrder: position }))
    .filter((row) => known.get(row.id) !== row.sortOrder);
}

// An ordered list of ids posted by the drag handle. Untrusted: null unless it is
// a non-empty array of distinct positive integers (at most `max`).
export function parseIdList(raw: unknown, max = 2000): number[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > max) return null;
  const ids = raw.map((value) => (typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : null));
  if (ids.some((id) => id === null) || new Set(ids).size !== ids.length) return null;
  return ids as number[];
}

export function nextSortOrder(rows: Ordered[]): number {
  return rows.reduce((max, row) => Math.max(max, row.sortOrder + 1), 0);
}

export interface ProgressInput {
  // Stored rows from item_progress, keyed by item id.
  stored: Map<number, boolean>;
  // Mock ids the student has a submitted attempt on.
  submittedMocks: Set<number>;
}

// A test item's completion is derived from attempts; everything else is read
// from item_progress. See the migration 20261008120000 for why.
export function isItemComplete(
  item: { id: number; refId: number | null; type: CurriculumItemType },
  progress: ProgressInput,
): boolean {
  if (item.type === "test") return item.refId !== null && progress.submittedMocks.has(item.refId);
  return progress.stored.get(item.id) === true;
}

// Progress per programme (shared modules, decision 1): a stored row counts only
// in the programme it was made in, and a test only for an attempt taken from
// that programme. An attempt outside any programme (course_id null) counts in
// none.
export function progressByCourse(
  stored: { completed: boolean | null; course_id: number; item_id: number }[],
  attempts: { course_id: number | null; mock_id: number }[],
): (courseId: number) => ProgressInput {
  const byCourse = new Map<number, ProgressInput>();
  const entry = (courseId: number) => {
    let found = byCourse.get(courseId);
    if (!found) byCourse.set(courseId, (found = { stored: new Map(), submittedMocks: new Set() }));
    return found;
  };
  for (const row of stored) entry(row.course_id).stored.set(row.item_id, row.completed === true);
  for (const row of attempts) if (row.course_id !== null) entry(row.course_id).submittedMocks.add(row.mock_id);
  return (courseId) => byCourse.get(courseId) ?? { stored: new Map(), submittedMocks: new Set() };
}

// The same item reached twice (a module attached to two subjects of one
// programme) is one item in that programme's count.
export function uniqueItems<T extends { id: number }>(items: T[]): T[] {
  return [...new Map(items.map((item) => [item.id, item])).values()];
}

export function summariseProgress(
  items: { id: number; refId: number | null; type: CurriculumItemType }[],
  progress: ProgressInput,
): { complete: number; percent: number; total: number } {
  const unique = uniqueItems(items);
  const complete = unique.filter((item) => isItemComplete(item, progress)).length;
  return { complete, percent: completionPercent(complete, unique.length), total: unique.length };
}

// A programme's subjects in order, and its full mocks apart: the mocks section
// is shown after the subjects whatever its sort_order.
export function splitSections<T extends { id: number; kind: string; sortOrder: number }>(
  sections: T[],
): { mocks: T | null; subjects: T[] } {
  const ordered = [...sections].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
  return {
    mocks: ordered.find((section) => section.kind === "mocks") ?? null,
    subjects: ordered.filter((section) => section.kind !== "mocks"),
  };
}

export function completionPercent(done: number, total: number): number {
  return total === 0 ? 0 : Math.round((done / total) * 100);
}

// Where an item opens for a student, when it opens by a plain link. A document
// opens through a form instead (null here), because opening it records progress
// and a GET must not write: Next prefetches links.
export function studentItemHref(
  courseId: number,
  item: { id: number; refId: number | null; type: CurriculumItemType },
  moduleId: number | null = null,
): string | null {
  // The programme rides along so an attempt started from here belongs to it.
  if (item.type === "test") return item.refId === null ? null : `/student/mocks/${item.refId}?course=${courseId}`;
  if (item.type === "text" || item.type === "video") {
    return `/student/programmes/${courseId}/items/${item.id}${moduleId === null ? "" : `?module=${moduleId}`}`;
  }
  return null;
}

// Where a student returns to after an item: the module page when they came
// from one (`moduleId` is a validated positive integer), else the programme.
export function studentReturnHref(courseId: number, moduleId: number | null, query = ""): string {
  return `/student/programmes/${courseId}${moduleId === null ? "" : `/modules/${moduleId}`}${query}`;
}

// The builder's outcomes, carried back on `?curriculum=` as a closed set so a
// URL can never put arbitrary text on the page.
export const curriculumMessages = {
  "item-added": { error: false, text: "Item added." },
  "item-failed": { error: true, text: "That item could not be added. Check the choice and try again." },
  "item-removed": { error: false, text: "Item removed." },
  "document-uploaded": { error: false, text: "Document uploaded. It is in the Documents library and at the end of the section." },
  "document-uploaded-module": {
    error: false,
    text: "Document uploaded. It is in the Documents library and added to this module.",
  },
  "video-uploaded": {
    error: false,
    text: "Video uploaded. It is in the Videos library and at the end of the section; it plays once VdoCipher finishes processing it.",
  },
  "video-uploaded-module": {
    error: false,
    text: "Video uploaded. It is in the Videos library and added to this module; it plays once VdoCipher finishes processing it.",
  },
  "upload-not-placed": {
    error: true,
    text: "The file was uploaded to its library, but could not be added to the section. Add it from the library below.",
  },
  "upload-not-placed-module": {
    error: true,
    text: "The file was uploaded to its library, but could not be added to the module. Add it from the library below.",
  },
  "moved": { error: false, text: "Order updated." },
  "module-attached": { error: false, text: "Module attached to the subject." },
  "module-already-attached": { error: true, text: "That module is already attached to this subject." },
  "module-attach-failed": { error: true, text: "That module could not be attached. Check the subject and module and try again." },
  "module-detached": { error: false, text: "Module detached. It is still in the library." },
  "mocks-added": { error: false, text: "Full mocks added. Place test items in it below." },
  "mocks-exists": { error: true, text: "This programme already has a full mocks section." },
  "mocks-failed": { error: true, text: "The full mocks section could not be added. Nothing changed." },
  "mocks-tests-only": { error: true, text: "The full mocks section holds tests only. Put videos, documents and readings in a subject or a module." },
  "mocks-no-modules": { error: true, text: "Modules attach to subjects, not to the full mocks section." },
  "not-programme": { error: true, text: "Only a programme has a curriculum." },
  "section-added": { error: false, text: "Section added." },
  "section-failed": { error: true, text: "That section could not be saved. A title of up to 200 characters is required." },
  "section-removed": { error: false, text: "Section and its items removed." },
  "change-failed": { error: true, text: "That change was not saved. Reload and try again." },
} as const;

export type CurriculumMessage = keyof typeof curriculumMessages;

// The panel a refused message belongs to, so it re-opens showing the sentence
// (the actions redirect with `?curriculum=<message>` and no panel).
const panelByMessage: Partial<Record<CurriculumMessage, string>> = {
  "item-failed": "add-item",
  "mocks-tests-only": "add-item",
  "upload-not-placed": "add-item",
  "module-already-attached": "attach-module",
  "module-attach-failed": "attach-module",
  "mocks-no-modules": "attach-module",
  "section-failed": "add-subject",
};

export function panelForMessage(message: CurriculumMessage | null): string | undefined {
  return message ? panelByMessage[message] : undefined;
}

export function parseCurriculumMessage(raw: unknown): CurriculumMessage | null {
  return typeof raw === "string" && Object.hasOwn(curriculumMessages, raw)
    ? (raw as CurriculumMessage)
    : null;
}

// Where an upload started from the curriculum builder or a module drawer
// should land. Untrusted: it arrives through a Server Action, so anything
// malformed is null.
export interface CoursePlacement {
  courseId: number;
  sectionId: number;
}

export interface ModulePlacement {
  moduleId: number;
}

export type Placement = CoursePlacement | ModulePlacement;

export function parsePlacement(raw: unknown): Placement | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  // The forms send the programme as a number and the section as a form string.
  const id = (field: unknown) => parsePositiveId(typeof field === "number" ? String(field) : field);
  const hasModule = value.moduleId !== undefined;
  const hasSection = value.courseId !== undefined || value.sectionId !== undefined;
  if (hasModule && hasSection) return null;
  if (hasModule) {
    const moduleId = id(value.moduleId);
    return moduleId === null ? null : { moduleId };
  }
  const courseId = id(value.courseId);
  const sectionId = id(value.sectionId);
  return courseId === null || sectionId === null ? null : { courseId, sectionId };
}
