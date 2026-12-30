import { describe, expect, it } from "vitest";

import { subjectClass, type ClassItem } from "./subject-class";

function item(id: number, type: ClassItem["type"]): ClassItem {
  return { id, title: `Item ${id}`, type };
}

describe("subjectClass", () => {
  it("lists a recording's module files and practice without itself", () => {
    const items = [
      item(1, "document"),
      item(2, "video"),
      item(3, "text"),
      item(4, "test"),
      item(6, "video"),
    ];
    const result = subjectClass(items[1], items);
    expect(result).not.toBeNull();
    expect(result!.files.map((row) => row.id)).toEqual([1, 3]);
    expect(result!.practice.map((row) => row.id)).toEqual([4]);
    expect(result!.recording).toBeNull();
  });

  it("finds the nearest recording before a document, reading or test, else the first", () => {
    const items = [
      item(1, "text"),
      item(2, "video"),
      item(3, "document"),
      item(4, "video"),
      item(5, "test"),
      item(6, "video"),
    ];
    expect(subjectClass(items[0], items)!.recording?.id).toBe(2);
    expect(subjectClass(items[2], items)!.recording?.id).toBe(2);
    expect(subjectClass(items[4], items)!.recording?.id).toBe(4);
  });

  it("returns no recording when the module has no video", () => {
    const items = [item(1, "document"), item(2, "text"), item(3, "test")];
    expect(subjectClass(items[0], items)!.recording).toBeNull();
    expect(subjectClass(items[2], items)!.recording).toBeNull();
  });

  it("returns null for an item outside a module or not in the module", () => {
    const direct = item(1, "video");
    expect(subjectClass(direct, null)).toBeNull();
    expect(subjectClass(direct, [item(2, "video")])).toBeNull();
  });

  it("leaves the selected item out of its own lists", () => {
    const items = [item(1, "document"), item(2, "test")];
    const result = subjectClass(items[1], items)!;
    expect(result.files.map((row) => row.id)).toEqual([1]);
    expect(result.practice).toEqual([]);
  });
});
