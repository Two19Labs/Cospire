import { describe, expect, it } from "vitest";

import { courseItems } from "@/features/curriculum/curriculum";

import {
  attachFailure,
  canHoldItem,
  groupAttachments,
  hasMocksSection,
  mocksSectionFailure,
  subjectsHolding,
} from "./attachments";

describe("attachFailure", () => {
  it("names a duplicate attachment", () => {
    expect(attachFailure({ code: "23505", message: "duplicate key" })).toBe("module-already-attached");
  });
  it("names the mocks section", () => {
    expect(attachFailure({ code: "P0001", message: "a module cannot be attached to the mocks section" })).toBe("mocks-no-modules");
  });
  it("falls back to a plain failure", () => {
    expect(attachFailure({ code: "42501", message: "denied" })).toBe("module-attach-failed");
    expect(attachFailure({})).toBe("module-attach-failed");
  });
});

describe("mocks section", () => {
  it("reports a second one as existing", () => {
    expect(mocksSectionFailure({ code: "23505" })).toBe("mocks-exists");
    expect(mocksSectionFailure({ code: "42501" })).toBe("mocks-failed");
  });
  it("holds only tests", () => {
    expect(canHoldItem({ kind: "mocks" }, "test")).toBe(true);
    expect(canHoldItem({ kind: "mocks" }, "video")).toBe(false);
    expect(canHoldItem({ kind: "subject" }, "video")).toBe(true);
  });
  it("is found among sections", () => {
    expect(hasMocksSection([{ kind: "subject" }])).toBe(false);
    expect(hasMocksSection([{ kind: "subject" }, { kind: "mocks" }])).toBe(true);
  });
});

const item = (id: number) => ({ body: null, id, ref_id: null, sort_order: id, title: `Item ${id}`, type: "text" as const });
const link = (moduleId: number, sectionId: number, sortOrder: number, title: string, ids: number[]) => ({
  module_id: moduleId,
  modules: { curriculum_items: ids.map(item), title },
  section_id: sectionId,
  sort_order: sortOrder,
});

describe("groupAttachments", () => {
  it("groups by subject, ordered, with each module's items in order", () => {
    const grouped = groupAttachments([
      link(5, 1, 1, "B", [3, 2]),
      link(4, 1, 0, "A", []),
      link(4, 2, 0, "A", [7]),
      { module_id: 9, modules: null, section_id: 2, sort_order: 1 },
    ]);
    expect(grouped.get(1)?.map((m) => [m.title, m.items.map((i) => i.id)])).toEqual([["A", []], ["B", [2, 3]]]);
    expect(grouped.get(2)).toHaveLength(1);
  });
});

describe("a module under two subjects", () => {
  const attached = groupAttachments([link(5, 1, 0, "B", [2, 3]), link(5, 2, 0, "B", [2, 3])]);
  const subjects = [{ id: 1, items: [{ id: 1 }], title: "Quant" }, { id: 2, items: [], title: "Verbal" }, { id: 3, items: [], title: "GD" }];

  it("counts its items once in the course", () => {
    expect(courseItems(subjects, attached)).toHaveLength(3);
  });
  it("leaves draft tests out, as the student does", () => {
    expect(courseItems([{ items: [{ id: 1, status: "draft" }, { id: 2, status: "published" }] }], new Map())).toHaveLength(1);
  });
  it("is found as already in the course", () => {
    expect(subjectsHolding(attached, subjects, 5).map((s) => s.title)).toEqual(["Quant", "Verbal"]);
    expect(subjectsHolding(attached, subjects, 6)).toEqual([]);
  });
});
