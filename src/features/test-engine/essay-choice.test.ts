import { describe, expect, it } from "vitest";

import { essaysNotCounted, wordCount } from "./essay-choice";

const essay = (id: number, answered = false, marksAwarded: number | null = null, sectionId = 1) => ({ answered, id, marksAwarded, sectionId });

describe("essaysNotCounted", () => {
  it("keeps one essay a section: the best marked, else the written one, else the first", () => {
    expect([...essaysNotCounted([essay(1), essay(2)])]).toEqual([2]);
    expect([...essaysNotCounted([essay(1), essay(2, true)])]).toEqual([1]);
    expect([...essaysNotCounted([essay(1, true, 0), essay(2, true, 12)])]).toEqual([1]);
  });

  it("leaves a single essay, and other sections, alone", () => {
    expect(essaysNotCounted([essay(1), essay(2, true, 5, 2)]).size).toBe(0);
  });
});

describe("wordCount", () => {
  it("counts runs of anything but space", () => {
    expect(wordCount("  One two,\nthree  ")).toBe(3);
    expect(wordCount("   ")).toBe(0);
  });
});
