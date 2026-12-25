import { describe, expect, it } from "vitest";

import type { LineKind } from "./figure-anchors-types";
import { classifyLine } from "./line-kind";

describe("classifyLine headings", () => {
  it.each<[string, string]>([
    ["QUANTS", "Quantitative Aptitude"],
    ["QA", "Quantitative Aptitude"],
    ["Quantitative Aptitude", "Quantitative Aptitude"],
    ["Quantitative Ability", "Quantitative Aptitude"],
    ["LOGICAL REASONING", "Logical Reasoning"],
    ["LR", "Logical Reasoning"],
    ["DATA INTERPRETATION", "Data Interpretation"],
    ["DI", "Data Interpretation"],
    ["VARC", "Verbal Ability and Reading Comprehension"],
    ["DILR", "DILR"],
    ["  VERBAL ABILITY & RC  ", "VERBAL ABILITY & RC"],
  ])("classifies %j as heading %j", (text, section) => {
    expect(classifyLine(text)).toEqual({ kind: "heading", section });
  });

  it.each([
    "Mesa Mock 2",
    "A. Both are true",
    "A",
    "QUANTS.",
    "This is a sentence with many words in it.",
    "THIS HEADING IS NEVER GOING TO FIT WITHIN FORTY CHARACTERS",
  ])("does not treat %j as a heading", (text) => {
    expect(classifyLine(text).kind).toBe("text");
  });
});

describe("classifyLine labels", () => {
  it.each<[string, number, boolean]>([
    ["Q1. The average weight...", 1, false],
    ["Q.2 The value of...", 2, false],
    ["Q 8.   Four colleagues", 8, false],
    ["Q1.", 1, false],
    ["Q11. In March...", 11, false],
    ["1.", 1, false],
    ["2.", 2, false],
    ["12)", 12, false],
    ["1. The first question", 1, false],
    ["Sol 14. Component cost", 14, true],
    ["Sol 15.", 15, true],
    ["Solution 3:", 3, true],
    ["Ans 4.", 4, true],
    ["Ans. 7)", 7, true],
    ["Answer 9. Explanation", 9, true],
  ])("classifies %j as label %i (solution %j)", (text, number, solution) => {
    expect(classifyLine(text)).toEqual({ kind: "label", number, solution, ...(/^\d/.test(text) ? { bare: true } : {}) });
  });

  it("accepts the ends of the 1..300 range", () => {
    expect(classifyLine("300.")).toEqual({ kind: "label", number: 300, solution: false, bare: true });
    expect(classifyLine("0.")).toEqual({ kind: "text" });
    expect(classifyLine("301.")).toEqual({ kind: "text" });
    expect(classifyLine("Q301.")).toEqual({ kind: "text" });
  });

  it.each([
    "a. 60 b. 54 c. 57.2",
    "(a) 500 (b) 550",
    "A. 14L",
    "A.   Both are true",
    "1.25 × 0.9 = 1.125",
    "1/3 + 1/4 = 7/12",
    "24 + 1 = 25",
    "(1 + 25) ÷ 2 = 13",
    "2024. was",
    "3D/16 = 45/2",
    "I. All books",
    "a. All books are papers.",
    "Q1.25 is not a label",
    "1. 2 + 3 = 5",
  ])("does not treat %j as a label", (text) => {
    expect(classifyLine(text).kind).toBe("text");
  });
});

describe("classifyLine directions", () => {
  it.each<[string, number, number]>([
    ["Directions for questions 11 to 14:", 11, 14],
    ["Directions (Q.6-8): Study the table", 6, 8],
    ["Questions 6-8 are based on the following", 6, 8],
    ["Read the passage and answer questions 21 – 24.", 21, 24],
    ["Read the passage and answer Q 21-24", 21, 24],
  ])("classifies %j as directions %i to %i", (text, first, last) => {
    expect(classifyLine(text)).toEqual({ kind: "directions", first, last });
  });
});

describe("classifyLine solutions", () => {
  it.each([
    "Solutions",
    "SOLUTIONS",
    "Answer Key",
    "Answer key and solutions",
    "Explanations",
    "Detailed Solutions",
    "Hints and Solutions",
  ])("classifies %j as the solutions opener", (text) => {
    expect(classifyLine(text)).toEqual({ kind: "solutions" });
  });
});

describe("classifyLine text", () => {
  it.each([
    "",
    "   ",
    "The average weight of 10 students is 50 kg.",
    "Both statements are true.",
    "Study the table and answer the questions that follow.",
  ])("classifies %j as text", (text) => {
    const expected: LineKind = { kind: "text" };
    expect(classifyLine(text)).toEqual(expected);
  });
});

describe("review regressions", () => {
  it.each(["Q1 120 140 150", "Q4 revenue was 20", "Q3 2023", "Answer 3 questions from the following", "Sol 14 apples", "1) 24 2) 36", "HCF", "TRUE", "A B C D", "NOTE", "Questions on 10-15 marks", "Directions for questions 14 to 11"])(
    "%s is text",
    (line) => expect(classifyLine(line)).toEqual({ kind: "text" }),
  );
  it("reads 'Question 7:' as a label and ANSWERS as the solutions opener", () => {
    expect(classifyLine("Question 7:")).toEqual({ kind: "label", number: 7, solution: false });
    expect(classifyLine("Question 1")).toEqual({ kind: "label", number: 1, solution: false });
    expect(classifyLine("ANSWERS")).toEqual({ kind: "solutions" });
    expect(classifyLine("Directions for questions 6 and 7:")).toEqual({ kind: "directions", first: 6, last: 7 });
  });
});

describe("inline solutions", () => {
  it.each(["Solution:", "Explanation:", "Answer:"])("%s is not the solutions opener", (line) => expect(classifyLine(line).kind).not.toBe("solutions"));
});

describe("classifyLine answer-key solutions (Ashoka)", () => {
  it("reads a solutions heading with its section before or after", () => {
    expect(classifyLine("SOLUTION QA")).toEqual({ kind: "solutions", section: "Quantitative Aptitude" });
    expect(classifyLine("LR SOLUTIONS")).toEqual({ kind: "solutions", section: "Logical Reasoning" });
    expect(classifyLine("SOLUTIONS")).toEqual({ kind: "solutions" });
  });

  it("reads an answer-key line as that question's solution label", () => {
    expect(classifyLine("QUESTION 1 - A")).toEqual({ kind: "label", number: 1, solution: true });
    expect(classifyLine("Q 3 - B")).toEqual({ kind: "label", number: 3, solution: true });
    expect(classifyLine("Q4- (c)")).toEqual({ kind: "label", number: 4, solution: true });
    expect(classifyLine("Q1 - A table shows sales")).not.toEqual({ kind: "label", number: 1, solution: true });
  });
});

describe("MUSAT DSAI headings", () => {
  it("reads a section heading that ends in its question count", () => {
    expect(classifyLine("Section 3: Data Interpretation (10 questions)")).toEqual({ kind: "heading", section: "Data Interpretation" });
    expect(classifyLine("Section 2: Logical Reasoning (5 questions)")).toEqual({ kind: "heading", section: "Logical Reasoning" });
  });

  it("reads directions for one question", () => {
    expect(classifyLine("Directions for Question 1: The line graph shows the sales")).toEqual({ kind: "directions", first: 1, last: 1 });
    expect(classifyLine("Directions for Questions 3 to 5: The table")).toEqual({ kind: "directions", first: 3, last: 5 });
    expect(classifyLine("Directions for question 2024 sales").kind).toBe("text");
  });
});
