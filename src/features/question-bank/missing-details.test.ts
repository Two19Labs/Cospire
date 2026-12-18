import { describe, expect, it } from "vitest";

import type { StagedQuestion } from "./import-spec";
import { findMissing, normaliseMissingMarks } from "./missing-details";

function question(overrides: Partial<StagedQuestion> = {}): StagedQuestion {
  return {
    accepted: [],
    body: "Q",
    correctOptions: [1],
    difficulty: "easy",
    figures: [],
    images: [],
    marks: "3",
    notes: [],
    options: ["a", "b"],
    parentPosition: null,
    sectionName: "Quantitative Aptitude",
    solution: "",
    solutionFigures: [],
    solutionImages: [],
    source: "Q",
    tolerance: "",
    topic: "Ratios",
    type: "mcq",
    ...overrides,
  };
}

const bank = ["Quantitative Aptitude", "Logical Reasoning", "Data Interpretation"];

describe("findMissing", () => {
  it("reports marks missing when no answerable question carries one", () => {
    const items = [question({ marks: "" }), question({ marks: "" }), question({ marks: "", sectionName: "" })];
    expect(findMissing(items, bank).marks).toBe(true);
  });

  it("reports marks present when any answerable question carries one", () => {
    const items = [question({ marks: "" }), question({ marks: "2" })];
    expect(findMissing(items, bank).marks).toBe(false);
  });

  it("ignores a DI set's placeholder marks", () => {
    const items = [question({ type: "di_stimulus", marks: "0" }), question({ marks: "" })];
    expect(findMissing(items, bank).marks).toBe(true);
  });

  it("does not ask for marks without answerable questions", () => {
    expect(findMissing([], bank).marks).toBe(false);
    expect(findMissing([question({ type: "di_stimulus", marks: "0" })], bank).marks).toBe(false);
  });

  it("reports nothing missing when every question is complete", () => {
    const items = [question({}), question({ marks: "1", sectionName: "Logical Reasoning" })];
    expect(findMissing(items, bank)).toEqual({ marks: false, sectionless: 0, unknownSections: [] });
  });

  it("counts questions with no section", () => {
    const items = [
      question({}),
      question({ sectionName: "" }),
      question({ sectionName: "   " }),
      question({ sectionName: "" }),
    ];
    expect(findMissing(items, bank).sectionless).toBe(3);
  });

  it("lists section names the bank lacks, ignoring case and repeated whitespace", () => {
    const items = [
      question({ sectionName: "Verbal Ability" }),
      question({ sectionName: "verbal  ability" }),
      question({ sectionName: "QUANTITATIVE APTITUDE" }),
      question({ sectionName: "" }),
    ];
    expect(findMissing(items, bank).unknownSections).toEqual(["Verbal Ability"]);
  });
});

describe("normaliseMissingMarks", () => {
  it.each([
    [".5", "0.5"],
    ["1.500", "1.5"],
    ["1e1", "10"],
    ["0.01", "0.01"],
    ["100", "100"],
    ["", ""],
    ["0", ""],
    ["101", ""],
    ["NaN", ""],
  ])("converts %j to %j", (raw, expected) => {
    expect(normaliseMissingMarks(raw)).toBe(expected);
  });
});
