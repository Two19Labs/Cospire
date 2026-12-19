import { describe, expect, it } from "vitest";

import { readFigureAnchors } from "./anchor-input";

const valid = { n: 1, section: "QA", number: 2, part: "question", set: false };

describe("readFigureAnchors", () => {
  it("reads valid anchors and keeps only the contract's fields", () => {
    expect(readFigureAnchors(JSON.stringify([valid, { ...valid, n: 3, section: null, number: null, part: "solution", set: true, extra: "x" }]))).toEqual([
      valid,
      { n: 3, section: null, number: null, part: "solution", set: true },
    ]);
  });

  it("returns nothing for values that are not a JSON array", () => {
    expect(readFigureAnchors(null)).toEqual([]);
    expect(readFigureAnchors(42)).toEqual([]);
    expect(readFigureAnchors([valid])).toEqual([]);
    expect(readFigureAnchors("not json")).toEqual([]);
    expect(readFigureAnchors("")).toEqual([]);
    expect(readFigureAnchors("null")).toEqual([]);
    expect(readFigureAnchors(JSON.stringify({ n: 1 }))).toEqual([]);
    expect(readFigureAnchors(JSON.stringify("text"))).toEqual([]);
  });

  it("refuses an array longer than 500 entries", () => {
    const entries = Array.from({ length: 500 }, (_, index) => ({ ...valid, n: index + 1 }));
    expect(readFigureAnchors(JSON.stringify(entries))).toHaveLength(500);
    expect(readFigureAnchors(JSON.stringify([...entries, valid]))).toEqual([]);
  });

  it("drops entries that are not objects", () => {
    expect(readFigureAnchors(JSON.stringify([null, 1, "x", [], [valid], true, valid]))).toEqual([valid]);
  });

  it("keeps only an integer n from 1 to 999", () => {
    const numbers = [0, 1000, -1, 1.5, "1", null, undefined];
    expect(readFigureAnchors(JSON.stringify([...numbers.map((n) => ({ ...valid, n }))]))).toEqual([]);
    expect(readFigureAnchors(JSON.stringify([{ ...valid, n: 1 }, { ...valid, n: 999 }]))).toEqual([
      { ...valid, n: 1 },
      { ...valid, n: 999 },
    ]);
  });

  it("keeps only a null or at most 100-character string section", () => {
    const hundred = "a".repeat(100);
    const entries = [
      { ...valid, section: null },
      { ...valid, section: "" },
      { ...valid, section: hundred },
      { ...valid, section: "a".repeat(101) },
      { ...valid, section: 4 },
      { ...valid, section: undefined },
      { ...valid, section: ["QA"] },
    ];
    expect(readFigureAnchors(JSON.stringify(entries))).toEqual([
      { ...valid, section: null },
      { ...valid, section: "" },
      { ...valid, section: hundred },
    ]);
  });

  it("keeps only a null or integer 1..999 number", () => {
    const numbers = [0, 1000, 2.5, "2", undefined];
    expect(readFigureAnchors(JSON.stringify([...numbers.map((number) => ({ ...valid, number }))]))).toEqual([]);
    expect(readFigureAnchors(JSON.stringify([{ ...valid, number: null }, { ...valid, number: 1 }, { ...valid, number: 999 }]))).toEqual([
      { ...valid, number: null },
      { ...valid, number: 1 },
      { ...valid, number: 999 },
    ]);
  });

  it("accepts part only as question or solution and set only as a boolean", () => {
    const entries = [
      { ...valid, part: "Question" },
      { ...valid, part: "answer" },
      { ...valid, part: null },
      { ...valid, part: undefined },
      { ...valid, set: "true" },
      { ...valid, set: 0 },
      { ...valid, set: null },
      { ...valid, set: undefined },
    ];
    expect(readFigureAnchors(JSON.stringify(entries))).toEqual([]);
    expect(readFigureAnchors(JSON.stringify([{ ...valid, part: "solution" }, { ...valid, set: true }]))).toEqual([
      { ...valid, part: "solution" },
      { ...valid, set: true },
    ]);
  });
});
