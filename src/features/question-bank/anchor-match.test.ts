import { describe, expect, it } from "vitest";

import { attachByAnchor, questionPositionLabels } from "./anchor-match";
import type { FigureAnchor } from "./figure-anchors-types";
import type { StagedQuestion } from "./import-spec";
import { placedFigureNumber, placedNote } from "./paper-import";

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
  it("keeps the chart of a one-question directions line on that question, not the set after it", () => {
    const items = [question("Data Interpretation"), question("Data Interpretation"), stimulus("Data Interpretation"), question("Data Interpretation", { parentPosition: 2 })];
    attachByAnchor(items, [
      anchor({ n: 3, section: "Data Interpretation", number: 1, set: true }),
      anchor({ n: 4, section: "Data Interpretation", number: 2, set: true }),
    ]);
    expect(items.map(({ parsed }) => parsed.figures)).toEqual([[3], [4], [], []]);
  });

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
      "We added Figure 1 here based on where it sits in the paper. Check it belongs; if not, use Move.",
    ]);
    expect(placedNote.test(items[1].parsed.notes[0])).toBe(true);
    expect(placedFigureNumber(items[1].parsed.notes[0])).toBe(1);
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
      "We added Figure 7 to this DI set based on where it sits in the paper. Check it belongs; if not, use Move.",
    ]);
    expect(placedFigureNumber(items[0].parsed.notes[0])).toBe(7);
    expect(items[1].parsed.figures).toEqual([]);
    expect(items[2].parsed.figures).toEqual([8]);
  });

  it("puts a solution anchor in solutionFigures and names the solution in the note", () => {
    const items = [question("Quantitative Aptitude")];

    attachByAnchor(items, [anchor({ n: 5, section: "Quantitative Aptitude", number: 1, part: "solution" })]);

    expect(items[0].parsed.figures).toEqual([]);
    expect(items[0].parsed.solutionFigures).toEqual([5]);
    expect(items[0].parsed.notes).toEqual([
      "We added Figure 5 to this solution based on where it sits in the paper. Check it belongs; if not, use Move.",
    ]);
    expect(placedFigureNumber(items[0].parsed.notes[0])).toBe(5);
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

    it("moves a picture to where the layout puts it, names both by position, and records placedFrom", () => {
      const items = lr();
      items[0].parsed.figures = [7];
      attachByAnchor(items, [anchor({ n: 7, number: 2 })]);
      expect(items[0].parsed.figures).toEqual([]);
      expect(items[1].parsed.figures).toEqual([7]);
      expect(items[1].parsed.notes).toEqual([
        "We moved Figure 7 here. The AI had attached it to Logical Reasoning Q1, but in the paper it sits with this question. If that's wrong, use Move.",
      ]);
      expect(items[1].parsed.placedFrom).toEqual({ 7: { position: 0 } });
      expect(placedNote.test(items[1].parsed.notes[0])).toBe(true);
      expect(placedFigureNumber(items[1].parsed.notes[0])).toBe(7);
    });

    it("names a DI sub-question and solution source when moving a chart to a DI set", () => {
      const items = [
        stimulus("Data Interpretation"),
        question("Data Interpretation", { parentPosition: 0 }),
        question("Data Interpretation", { parentPosition: 0, solutionFigures: [7] }),
        stimulus("Data Interpretation"),
        question("Data Interpretation", { parentPosition: 3 }),
      ];
      attachByAnchor(items, [anchor({ n: 7, section: "Data Interpretation", number: 3, set: true })]);
      const labels = questionPositionLabels(items);
      expect(labels.get(items[0].parsed)).toBe("DI set 1");
      expect(labels.get(items[2].parsed)).toBe("Data Interpretation Q2 (DI set 1)");
      expect(labels.get(items[3].parsed)).toBe("DI set 2");
      expect(items[2].parsed.solutionFigures).toEqual([]);
      expect(items[3].parsed.figures).toEqual([7]);
      expect(items[3].parsed.placedFrom).toEqual({ 7: { inSolution: true, position: 2 } });
      expect(items[3].parsed.notes).toEqual([
        "We moved Figure 7 to this DI set. The AI had attached it to the solution of Data Interpretation Q2 (DI set 1), but in the paper it sits with this set. If that's wrong, use Move.",
      ]);
      expect(placedFigureNumber(items[3].parsed.notes[0])).toBe(7);
    });

    it("keeps an AI placement the layout cannot confirm, and flags it", () => {
      const items = lr();
      items[1].parsed.solutionFigures = [7];
      attachByAnchor(items, [anchor({ n: 7 })]);
      expect(items[1].parsed.solutionFigures).toEqual([7]);
      expect(items[1].parsed.notes).toEqual([
        "We kept Figure 7 on this solution. The AI attached it here, but we could not find its spot in the paper. Check it belongs; if not, use Move.",
      ]);
      expect(placedNote.test(items[1].parsed.notes[0])).toBe(true);
      expect(placedFigureNumber(items[1].parsed.notes[0])).toBe(7);
    });

    it("leaves a picture neither placed alone", () => {
      const items = lr();
      attachByAnchor(items, [anchor({ n: 7 })]);
      expect(items.flatMap((i) => [...i.parsed.figures, ...i.parsed.notes])).toEqual([]);
    });
  });
});
