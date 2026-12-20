import { describe, expect, it } from "vitest";

import { labelPaperItems, type StagedQuestion } from "./import-spec";
import { emptyMissingAnswers } from "./missing-details";
import {
  applyMissingAnswers,
  defaultPaperSettings,
  dismissFigure,
  joinableSet,
  looseFigures,
  moveItem,
  orderedItems,
  paperFlags,
  paperSections,
  placeFigure,
  placedFigureNumber,
  setParent,
  shortLabel,
  updateItem,
  type PaperData,
  type PaperItem,
} from "./paper-import";

function question(overrides: Partial<StagedQuestion> = {}): StagedQuestion {
  return {
    accepted: [],
    body: "What is 2 + 2?",
    correctOptions: [1],
    difficulty: "easy",
    figures: [],
    images: [],
    marks: "3",
    notes: [],
    options: ["3", "4"],
    parentPosition: null,
    sectionName: "Quantitative Aptitude",
    solution: "",
    solutionFigures: [],
    solutionImages: [],
    source: "Q",
    tolerance: "",
    topic: "Arithmetic",
    type: "mcq",
    ...overrides,
  };
}

function item(position: number, parsed: StagedQuestion | null, extra: Partial<PaperItem> = {}): PaperItem {
  return { id: position + 1, label: `Question ${position + 1}`, parsed, position, questionId: null, status: "pending_review", ...extra };
}

function data(items: PaperItem[], extra: Partial<PaperData> = {}): PaperData {
  return {
    bankOptions: {},
    bankTexts: {},
    batchId: "b",
    documentName: "Mock 1",
    imageUrls: {},
    items,
    newSections: [],
    roundName: null,
    sections: [{ id: 1, name: "Quantitative Aptitude" }, { id: 2, name: "Logical Reasoning" }],
    settings: defaultPaperSettings("Mock 1", []),
    topics: [],
    ...extra,
  };
}

describe("paperFlags", () => {
  it("flags a question with no answer, with the paper's own label, and leaves clean ones alone", () => {
    const paper = data([item(0, question()), item(1, question({ correctOptions: [] }))]);
    const flags = paperFlags(paper, 1);
    expect(flags).toHaveLength(1);
    expect(flags[0].item.position).toBe(1);
    expect(flags[0].flag.kind).toBe("problem");
  });

  it("clears a flag once the admin has fixed the question or left it out", () => {
    const flagged = data([item(0, question({ correctOptions: [] }))]);
    expect(paperFlags(updateItem(flagged, 0, { parsed: question() }), 1)).toHaveLength(0);
    expect(paperFlags(updateItem(flagged, 0, { skipped: true }), 1)).toHaveLength(0);
  });

  it("asks for a decision on a possible duplicate until one is made, and not for a linked set's sub-questions", () => {
    const duplicate = question({ duplicate: { candidates: [{ questionId: 7, sameText: false, similarity: 0.9, source: "bank" }], kind: "possible" } });
    const paper = data([item(0, duplicate)]);
    expect(paperFlags(paper, 1)[0].flag).toMatchObject({ kind: "decision" });
    expect(paperFlags(updateItem(paper, 0, { decision: { kind: "add" } }), 1)).toHaveLength(0);

    const set = question({ duplicate: { candidates: [{ questionId: 7, sameText: false, similarity: 0.9, source: "bank" }], kind: "possible" }, type: "di_stimulus" });
    const child = question({ correctOptions: [], parentPosition: 0 });
    const linked = data([item(0, set, { decision: { kind: "link", questionId: 7 } }), item(1, child)]);
    expect(paperFlags(linked, 1)).toHaveLength(0);
  });

  it("flags a figure that was not taken out until the admin has looked at it", () => {
    const figure = question({ notes: ["Figure 3 was not taken out of the document. Paste it in before approving."] });
    const paper = data([item(0, figure)]);
    expect(paperFlags(paper, 1)[0].flag.kind).toBe("figure");
    expect(paperFlags(updateItem(paper, 0, { seen: true }), 1)).toHaveLength(0);
  });

  it("puts the question the admin jumped to first", () => {
    const paper = data([item(0, question({ correctOptions: [] })), item(1, question({ correctOptions: [] }))], { focus: 1 });
    expect(paperFlags(paper, 1).map(({ item: entry }) => entry.position)).toEqual([1, 0]);
  });

  it("flags a picture placed by its position until the admin has looked at it", () => {
    const note = "Figure 3 was placed here by its position in the paper.";
    const paper = data([item(0, question({ notes: [note] }))]);
    expect(paperFlags(paper, 1)[0].flag).toEqual({ kind: "placed", reason: note });
    expect(paperFlags(updateItem(paper, 0, { seen: true }), 1)).toHaveLength(0);
    expect(placedFigureNumber(note)).toBe(3);
    expect(placedFigureNumber("Figure 3 was not taken out of the document.")).toBeNull();
  });
});

describe("paper figures", () => {
  const picture = (n: number) => `org/1/questions/figure-${n}.png`;
  const figureSet = (numbers: number[]) => Object.fromEntries(numbers.map((n) => [n, picture(n)]));

  it("lists unplaced pictures not yet attached or dismissed, in figure order", () => {
    const paper = data(
      [item(0, question({ images: [picture(1)] })), item(1, question({ solutionImages: [picture(3)] }))],
      { figures: { dismissed: [2], paths: figureSet([1, 2, 3, 4, 5]), placed: 2, total: 5, unplaced: [5, 2, 1, 3, 4] } },
    );
    expect(looseFigures(paper)).toEqual([{ n: 4, path: picture(4) }, { n: 5, path: picture(5) }]);
    expect(looseFigures(data([item(0, question())]))).toEqual([]);
  });

  it("places a picture on a question immutably and without duplicates", () => {
    const before = data([item(0, question())], {
      figures: { dismissed: [], paths: figureSet([1, 2]), placed: 0, total: 2, unplaced: [1, 2] },
    });
    const placed = placeFigure(before, 1, 0, false);
    expect(placed.items[0].parsed).toMatchObject({ figures: [1], images: [picture(1)] });
    expect(before.items[0].parsed).toMatchObject({ figures: [], images: [] });
    const again = placeFigure(placed, 1, 0, false);
    expect(again.items[0].parsed).toMatchObject({ figures: [1], images: [picture(1)] });
    expect(looseFigures(placed).map(({ n }) => n)).toEqual([2]);
  });

  it("places a picture on a solution apart from the question's images", () => {
    const before = data([item(0, question())], {
      figures: { dismissed: [], paths: figureSet([1, 2]), placed: 0, total: 2, unplaced: [1, 2] },
    });
    const placed = placeFigure(before, 2, 0, true);
    expect(placed.items[0].parsed).toMatchObject({ images: [], solutionFigures: [2], solutionImages: [picture(2)] });
  });

  it("moves a picture already attached to another question", () => {
    const before = data(
      [
        item(0, question({ figures: [1], images: [picture(1)] })),
        item(1, question({ solutionFigures: [2], solutionImages: [picture(2)] })),
      ],
      { figures: { dismissed: [], paths: figureSet([1, 2]), placed: 2, total: 2, unplaced: [] } },
    );
    const moved = placeFigure(before, 1, 1, false);
    expect(moved.items[0].parsed).toMatchObject({ figures: [], images: [] });
    expect(moved.items[1].parsed).toMatchObject({ figures: [1], images: [picture(1)], solutionImages: [picture(2)] });
    expect(before.items[0].parsed?.images).toEqual([picture(1)]);
  });

  it("clears a positional placement note from every question", () => {
    const before = data(
      [item(0, question()), item(1, question({ notes: ["Figure 1 was placed here by its position in the paper.", "Keep me."] }))],
      { figures: { dismissed: [], paths: figureSet([1]), placed: 0, total: 1, unplaced: [1] } },
    );
    const placed = placeFigure(before, 1, 0, false);
    expect(placed.items[0].parsed?.notes).toEqual([]);
    expect(placed.items[1].parsed?.notes).toEqual(["Keep me."]);
    expect(before.items[1].parsed?.notes).toHaveLength(2);
  });

  it("returns the data unchanged when the question or picture is missing", () => {
    const before = data([item(0, question()), item(1, null)], {
      figures: { dismissed: [], paths: figureSet([1]), placed: 0, total: 1, unplaced: [1] },
    });
    expect(placeFigure(before, 1, 9, false)).toBe(before);
    expect(placeFigure(before, 1, 1, false)).toBe(before);
    expect(placeFigure(before, 9, 0, false)).toBe(before);
  });

  it("dismisses an unplaced picture without attaching it", () => {
    const before = data([item(0, question())], {
      figures: { dismissed: [], paths: figureSet([1]), placed: 0, total: 1, unplaced: [1] },
    });
    const dismissed = dismissFigure(before, 1);
    expect(dismissed.figures?.dismissed).toEqual([1]);
    expect(before.figures?.dismissed).toEqual([]);
    expect(looseFigures(dismissed)).toEqual([]);
    expect(dismissFigure(dismissed, 1).figures?.dismissed).toEqual([1]);
    const noFigures = data([item(0, question())]);
    expect(dismissFigure(noFigures, 1)).toBe(noFigures);
  });
});

describe("applyMissingAnswers", () => {
  it("writes marks and a section onto the questions that lack them, creating a section the bank lacks", () => {
    const paper = data([item(0, question({ marks: "", sectionName: "" })), item(1, question({ marks: "2", sectionName: "Verbal" }))]);
    const applied = applyMissingAnswers(paper, {
      ...emptyMissingAnswers,
      marks: "4",
      sectionlessSection: "Logical Reasoning",
      unknownSections: { Verbal: { kind: "create" } },
    });
    expect(applied.items[0].parsed).toMatchObject({ marks: "4", sectionName: "Logical Reasoning" });
    expect(applied.items[1].parsed).toMatchObject({ marks: "2", sectionName: "Verbal" });
    expect(applied.newSections).toEqual(["Verbal"]);
  });

  it("files an unknown section under an existing one when asked", () => {
    const paper = data([item(0, question({ sectionName: "Quants" }))]);
    const applied = applyMissingAnswers(paper, { ...emptyMissingAnswers, unknownSections: { Quants: { kind: "under", section: "Quantitative Aptitude" } } });
    expect(applied.items[0].parsed?.sectionName).toBe("Quantitative Aptitude");
    expect(applied.newSections).toEqual([]);
  });
});

describe("paper sections and labels", () => {
  it("lists sections in paper order, counting a DI set by its sub-questions, and takes the paper's minutes", () => {
    const items = [
      item(0, question({ sectionMinutes: 40 })),
      item(1, question({ sectionName: "Data Interpretation", type: "di_stimulus" })),
      item(2, question({ parentPosition: 1, sectionName: "Data Interpretation" })),
      item(3, question({ parentPosition: 1, sectionName: "Data Interpretation" })),
    ];
    expect(paperSections(items)).toEqual([
      { minutes: 40, name: "Quantitative Aptitude", questions: 1 },
      { minutes: null, name: "Data Interpretation", questions: 2 },
    ]);
  });

  it("numbers questions per section with the overall count, and shortens the label for the index", () => {
    const labels = labelPaperItems([
      { parsed: question() },
      { parsed: question({ sectionName: "Logical Reasoning" }) },
      { parsed: question({ sectionName: "Logical Reasoning" }) },
    ]);
    expect(labels).toEqual(["Quantitative Aptitude, Q1 (1st overall)", "Logical Reasoning, Q1 (2nd overall)", "Logical Reasoning, Q2 (3rd overall)"]);
    expect(labels.map(shortLabel)).toEqual(["1", "2", "3"]);
  });
});

describe("V2 paper structure", () => {
  // 0 standalone, 1 set, 2-3 its questions, 4 standalone.
  const paper = () =>
    data([
      item(0, question()),
      item(1, question({ type: "di_stimulus", body: "Table", sectionName: "DI" })),
      item(2, question({ parentPosition: 1, sectionName: "DI" })),
      item(3, question({ parentPosition: 1, sectionName: "DI" })),
      item(4, question()),
    ]);
  const order = (value: PaperData) => orderedItems(value).map((entry) => entry.position);

  it("keeps each set followed by its questions when moved", () => {
    expect(order(paper())).toEqual([0, 1, 2, 3, 4]);
    expect(order(moveItem(paper(), 1, -1))).toEqual([1, 2, 3, 0, 4]);
    expect(order(moveItem(moveItem(paper(), 4, -1), 4, -1))).toEqual([4, 0, 1, 2, 3]);
    expect(moveItem(paper(), 0, -1)).toEqual(paper());
  });

  it("lets a question leave its set and stay after it, even after a reorder", () => {
    const moved = setParent(moveItem(paper(), 4, -1), 2, null);
    expect(order(moved)).toEqual([0, 4, 1, 3, 2]);
    expect(moved.items[2].parsed?.parentPosition).toBeNull();
  });

  it("only offers the set read directly before a question", () => {
    const value = paper();
    expect(joinableSet(value, value.items[4])).toBe(1);
    expect(joinableSet(value, value.items[0])).toBeNull();
    expect(joinableSet(value, value.items[2])).toBeNull();
    const joined = setParent(value, 4, 1);
    expect(joined.items[4].parsed?.sectionName).toBe("DI");
    expect(order(joined)).toEqual([0, 1, 2, 3, 4]);
    expect(orderedItems(joined).filter((entry) => entry.parsed?.parentPosition === 1).length).toBe(3);
  });
});
