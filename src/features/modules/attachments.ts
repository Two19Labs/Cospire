import type { CurriculumItemType, CurriculumMessage } from "@/features/curriculum/curriculum";

import { missingItemTitle } from "./modules";
import type { ModuleItem } from "./queries/get-module";

// Pure rules for attaching modules to a programme's subjects. Kept out of
// `queries/` and `actions/` (both `server-only`) so a unit test can reach them.

export const mocksSectionTitle = "Full mocks";

interface DbError {
  code?: string | null;
  message?: string | null;
}

// The primary key (section_id, module_id) refuses a second attachment (23505);
// the `section_modules_validate` trigger refuses the mocks section. Anything
// else is a plain failure: the admin gets a sentence, never a database error.
export function attachFailure(error: DbError): CurriculumMessage {
  if (error.code === "23505") return "module-already-attached";
  if ((error.message ?? "").includes("mocks section")) return "mocks-no-modules";
  return "module-attach-failed";
}

// A second `mocks` section hits the partial unique index.
export function mocksSectionFailure(error: DbError): CurriculumMessage {
  return error.code === "23505" ? "mocks-exists" : "mocks-failed";
}

// The mocks section holds only test items (`validate_curriculum_item_parent`).
export function isMocksSection(section: { kind: string }): boolean {
  return section.kind === "mocks";
}

export function canHoldItem(section: { kind: string }, itemType: string): boolean {
  return !isMocksSection(section) || itemType === "test";
}

export function hasMocksSection(sections: { kind: string }[]): boolean {
  return sections.some(isMocksSection);
}

export interface AttachedModule {
  // How many courses the module is attached to (this one included), for
  // "used in N courses".
  courseCount: number;
  // The module's items in order.
  items: ModuleItem[];
  moduleId: number;
  sortOrder: number;
  title: string;
}

export interface AttachedItemRow {
  body: string | null;
  id: number;
  ref_id: number | null;
  sort_order: number;
  title: string | null;
  type: CurriculumItemType;
}

// Raw `section_modules` rows with the module's title and its items
// embedded, grouped by subject in attachment order (ties break on module id).
export interface AttachmentRow {
  module_id: number;
  modules: { curriculum_items: AttachedItemRow[] | null; title: string } | null;
  section_id: number;
  sort_order: number;
}

// `titles` holds the library titles, keyed `type:refId` (`loadItemTitles`).
export function groupAttachments(rows: AttachmentRow[], titles = new Map<string, string>()): Map<number, AttachedModule[]> {
  const result = new Map<number, AttachedModule[]>();
  for (const row of rows) {
    if (!row.modules) continue;
    const list = result.get(row.section_id) ?? [];
    list.push({
      // This course at least; the query raises it to the real number.
      courseCount: 1,
      items: [...(row.modules.curriculum_items ?? [])]
        .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
        .map((item) => ({
          body: item.body,
          id: item.id,
          refId: item.ref_id,
          status: item.type === "test" ? (titles.get(`test-status:${item.ref_id}`) ?? null) : null,
          title: item.title ?? titles.get(`${item.type}:${item.ref_id}`) ?? missingItemTitle(item.type),
          type: item.type,
        })),
      moduleId: row.module_id,
      sortOrder: row.sort_order,
      title: row.modules.title,
    });
    result.set(row.section_id, list);
  }
  for (const list of result.values()) list.sort((a, b) => a.sortOrder - b.sortOrder || a.moduleId - b.moduleId);
  return result;
}

// The subjects of this course that already hold the module.
export function subjectsHolding(
  attached: Map<number, AttachedModule[]>,
  subjects: { id: number; title: string }[],
  moduleId: number,
): { id: number; title: string }[] {
  return subjects.filter((subject) => attached.get(subject.id)?.some((module) => module.moduleId === moduleId));
}

// Module ids are the `id` that `planMove` and `nextSortOrder` work on.
export function toOrdered(modules: { moduleId: number; sortOrder: number }[]) {
  return modules.map((row) => ({ id: row.moduleId, sortOrder: row.sortOrder }));
}
