import { describe, expect, it } from "vitest";

import { attachByAnchor } from "./anchor-match";
import type { FigureAnchor } from "./figure-anchors-types";
import type { StagedQuestion } from "./import-spec";

function question(sectionName: string, overrides: Partial<StagedQuestion> = {}): { parsed: StagedQuestion } {
  return {
    parsed: {
      accepted: [],
      body: "Q",
      correctOptions: [0],
      difficulty: "easy",
      figures: [],
      images: [],
      marks: "1",
      notes: [],
      options: ["a", "b"],
      parentPosition: null,
      sectionName,
      solution: "",
      solutionFigures: [],
      solutionImages: [],
      source: "Q",
      tolerance: "",
      topic: "Topic",
      type: "mcq",
      ...overrides,
    },
  };
}

function stimulus(sectionName: string): { parsed: StagedQuestion } {
  return question(sectionName, { type: "di_stimulus", marks: "0", options: [], correctOptions: [] });
}

function anchor(overrides: Partial<FigureAnchor> & Pick<FigureAnchor, "n">): FigureAnchor {
  return { section: null, number: null, part: "question", set: false, ...overrides };
}

describe("attachByAnchor", () => {
  it("restarts question numbering in each section", () => {
    const items = [
      question("Quantitative Aptitude"),
      question("Quantitative Aptitude"),
      question("Logical Reasoning"),
      question("Logical Reasoning"),
    ];

    attachByAnchor(items, [
      anchor({ n: 1, section: "QUANTS", number: 2 }),
      anchor({ n: 2, section: "LR", number: 1 }),
      anchor({ n: 3, section: "Logical Reasoning", number: 2 }),
    ]);

    expect(items[0].parsed.figures).toEqual([]);
    expect(items[1].parsed.figures).toEqual([1]);
    expect(items[2].parsed.figures).toEqual([2]);
    expect(items[3].parsed.figures).toEqual([3]);
    expect(items[1].parsed.notes).toEqual([
      "Figure 1 was placed here by its position in the paper. Check it belongs.",
    ]);
  });

  it("falls back to overall numbering when a section continues the count", () => {
    const items = [
      question("Quantitative Aptitude"),
      question("Quantitative Aptitude"),
      question("Logical Reasoning"),
      question("Logical Reasoning"),
    ];

    attachByAnchor(items, [
      // Q3 is the first question of Logical Reasoning under continuous numbering.
      anchor({ n: 1, section: "Logical Reasoning", number: 3 }),
      // A number that fits inside its own section stays per-section.
      anchor({ n: 2, section: "Quantitative Aptitude", number: 2 }),
    ]);

    expect(items[1].parsed.figures).toEqual([2]);
    expect(items[2].parsed.figures).toEqual([1]);
    expect(items[3].parsed.figures).toEqual([]);
  });

  it("places a DI set passage on its stimulus, not on the first sub-question", () => {
    const items = [
      stimulus("Data Interpretation"),
      question("Data Interpretation", { parentPosition: 0 }),
      question("Data Interpretation", { parentPosition: 0 }),
      question("Data Interpretation", { parentPosition: 0 }),
    ];

    attachByAnchor(items, [
      anchor({ n: 7, section: "DI", number: 1, set: true }),
      anchor({ n: 8, section: "Data Interpretation", number: 2 }),
    ]);

    expect(items[0].parsed.figures).toEqual([7]);
    expect(items[0].parsed.notes).toEqual([
      "Figure 7 was placed here by its position in the paper. Check it belongs.",
    ]);
    expect(items[1].parsed.figures).toEqual([]);
    expect(items[2].parsed.figures).toEqual([8]);
  });

  it("puts a solution anchor in solutionFigures and names the solution in the note", () => {
    const items = [question("Quantitative Aptitude")];

    attachByAnchor(items, [anchor({ n: 5, section: "Quantitative Aptitude", number: 1, part: "solution" })]);

    expect(items[0].parsed.figures).toEqual([]);
    expect(items[0].parsed.solutionFigures).toEqual([5]);
    expect(items[0].parsed.notes).toEqual([
      "Figure 5 was placed here by its position in the paper, in the solution. Check it belongs.",
    ]);
  });

  it("counts across all questions when the anchor has no section on a single-section paper", () => {
    const sectioned = [question("Logical Reasoning"), question("Logical Reasoning")];
    attachByAnchor(sectioned, [anchor({ n: 1, number: 2 })]);
    expect(sectioned[1].parsed.figures).toEqual([1]);

    const unsectioned = [question(""), question("")];
    attachByAnchor(unsectioned, [anchor({ n: 2, number: 1 })]);
    expect(unsectioned[0].parsed.figures).toEqual([2]);
  });

  it("skips a sectionless anchor when the paper has more than one section", () => {
    const items = [question("Quantitative Aptitude"), question("Logical Reasoning")];

    attachByAnchor(items, [
      anchor({ n: 1, number: 1 }),
      anchor({ n: 2, section: "Verbal Ability", number: 1 }),
    ]);

    expect(items[0].parsed.figures).toEqual([]);
    expect(items[1].parsed.figures).toEqual([]);
    expect(items[0].parsed.notes).toEqual([]);
    expect(items[1].parsed.notes).toEqual([]);
  });
});

describe("attachByAnchor: a chart before a new DI set", () => {
  it("goes to the next set's passage, not the question above it", () => {
    const items = [question("DI"), stimulus("DI"), question("DI", { parentPosition: 1 })];
    attachByAnchor(items, [anchor({ n: 4, number: 1, section: "DI" })]);
    expect(items[1].parsed.figures).toEqual([4]);
    expect(items[0].parsed.figures).toEqual([]);
  });

  describe("agree or flag against the AI reply", () => {
    const lr = () => [question("LR", { body: "First" }), question("LR", { body: "Second" })];

    it("keeps an AI placement the layout agrees with, with no note", () => {
      const items = lr();
      items[0].parsed.figures = [7];
      attachByAnchor(items, [anchor({ n: 7, number: 1 })]);
      expect(items[0].parsed.figures).toEqual([7]);
      expect(items[0].parsed.notes).toEqual([]);
    });

    it("moves a picture to where the layout puts it and names both", () => {
      const items = lr();
      items[0].parsed.figures = [7];
      attachByAnchor(items, [anchor({ n: 7, number: 2 })]);
      expect(items[0].parsed.figures).toEqual([]);
      expect(items[1].parsed.figures).toEqual([7]);
      expect(items[1].parsed.notes).toEqual([
        'Figure 7 was placed here by its position in the paper; the AI reply put it on "First". Check it belongs.',
      ]);
    });

    it("keeps an AI placement the layout cannot confirm, and flags it", () => {
      const items = lr();
      items[1].parsed.solutionFigures = [7];
      attachByAnchor(items, [anchor({ n: 7 })]);
      expect(items[1].parsed.solutionFigures).toEqual([7]);
      expect(items[1].parsed.notes).toEqual([
        "Figure 7 was placed here by the AI reply; its position in the paper could not confirm it. Check it belongs.",
      ]);
    });

    it("leaves a picture neither placed alone", () => {
      const items = lr();
      attachByAnchor(items, [anchor({ n: 7 })]);
      expect(items.flatMap((i) => [...i.parsed.figures, ...i.parsed.notes])).toEqual([]);
    });
  });
});
