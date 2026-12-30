import { describe, expect, it } from "vitest";

import { labelPaperItems, type StagedQuestion } from "./import-spec";
import {
  applyMissingAnswers,
  currentLabels,
  defaultPaperSettings,
  dismissFigure,
  changeFilled,
  exactMatches,
  fillDefaults,
  inLinkedSet,
  joinableSet,
  linkToBank,
  looseFigures,
  moveItem,
  movePlacedFigure,
  moveToSection,
  orderedItems,
  paperCheckSummary,
  paperFlags,
  paperNumberNote,
  paperSections,
  placeFigure,
  placedFigureNumber,
  placedNote,
  placeItem,
  setParent,
  shortLabel,
  syncFigures,
  toLookAt,
  topQuestionIds,
  updateItem,
  withSyncedFigures,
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
    expect(paperFlags(updateItem(paper, 0, { pictureChecked: true }), 1)).toHaveLength(0);
  });

  it("puts the question the admin jumped to first", () => {
    const paper = data([item(0, question({ correctOptions: [] })), item(1, question({ correctOptions: [] }))], { focus: 1 });
    expect(paperFlags(paper, 1).map(({ item: entry }) => entry.position)).toEqual([1, 0]);
  });

  it("flags a picture placed by layout or AI until the admin has looked at it", () => {
    const note = "We moved Figure 3 here. The AI had attached it to Logical Reasoning Q1, but in the paper it sits with this question. If that's wrong, use Move.";
    const paper = data([item(0, question({ notes: [note] }))]);
    expect(placedNote.test(note)).toBe(true);
    expect(paperFlags(paper, 1)[0].flag).toEqual({ kind: "placed", reason: note });
    expect(paperFlags(updateItem(paper, 0, { pictureChecked: true }), 1)).toHaveLength(0);
    expect(placedFigureNumber(note)).toBe(3);
    expect(placedFigureNumber("We added Figure 12 to this solution based on where it sits in the paper. Check it belongs; if not, use Move.")).toBe(12);
    expect(placedFigureNumber("We kept Figure 7 on this DI set. The AI attached it here, but we could not find its spot in the paper. Check it belongs; if not, use Move.")).toBe(7);
    expect(placedFigureNumber("Figure 3 was not taken out of the document.")).toBeNull();
  });
});

describe("picture warnings", () => {
  const moved = "We moved Figure 3 here. The AI had attached it to Data Interpretation Q1, but in the paper it sits with this question. If that's wrong, use Move.";

  it("keeps a picture warning after another problem on the question is fixed", () => {
    const paper = data([item(0, question({ marks: "", notes: [moved] }))]);
    expect(paperFlags(paper, 1)[0].flag.kind).toBe("problem");
    const fixed = updateItem(paper, 0, { parsed: question({ notes: [moved] }), seen: true });
    expect(paperFlags(fixed, 1)[0].flag).toEqual({ kind: "placed", reason: moved });
  });

  it("flags a question that mentions a chart it does not carry", () => {
    const body = "The line graph shows the sales of two products from 2020 to 2024.\n\nIn which year were sales highest?";
    const paper = data([item(0, question({ body }))]);
    expect(paperFlags(paper, 1)[0].flag.kind).toBe("figure");
    expect(paperFlags(updateItem(paper, 0, { pictureChecked: true }), 1)).toHaveLength(0);
    expect(paperFlags(data([item(0, question({ body, images: ["org/1/questions/c7188f62-ed68-41af-ab56-4b0035a23c95.png"] }))]), 1)).toHaveLength(0);
    expect(paperFlags(data([item(0, question({ body: "Figure out how many days the work takes." }))]), 1)).toHaveLength(0);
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

  it("clears a placement note and placedFrom entry from every question", () => {
    const before = data(
      [
        item(0, question()),
        item(
          1,
          question({
            notes: [
              "We moved Figure 1 here. The AI had attached it to Quantitative Aptitude Q1, but in the paper it sits with this question. If that's wrong, use Move.",
              "We added Figure 12 to this solution based on where it sits in the paper. Check it belongs; if not, use Move.",
              "Keep me.",
            ],
            placedFrom: { 1: { position: 0 }, 12: { position: 0 } },
          }),
        ),
      ],
      { figures: { dismissed: [], paths: figureSet([1, 12]), placed: 0, total: 2, unplaced: [1, 12] } },
    );
    const placed = placeFigure(before, 1, 0, false);
    expect(placed.items[0].parsed?.notes).toEqual([]);
    expect(placed.items[1].parsed?.notes).toEqual([
      "We added Figure 12 to this solution based on where it sits in the paper. Check it belongs; if not, use Move.",
      "Keep me.",
    ]);
    expect(placed.items[1].parsed?.placedFrom).toEqual({ 12: { position: 0 } });
    expect(before.items[1].parsed?.notes).toHaveLength(3);
  });

  it("keeps figures and solutionFigures in step when saving picked and removed images", () => {
    const paths = figureSet([1, 2, 7]);
    // Unextracted figure 3 has no path in `paths` and must be preserved.
    expect(syncFigures([1, 3, 7], [picture(1)], paths)).toEqual([1, 3]);
    expect(syncFigures([], [picture(7)], paths)).toEqual([7]);

    const initial = data(
      [
        item(
          0,
          question({
            figures: [3, 7],
            images: [picture(7)],
            notes: [
              "We moved Figure 7 here. The AI had attached it to Logical Reasoning Q1, but in the paper it sits with this question. If that's wrong, use Move.",
              "Keep me.",
            ],
            placedFrom: { 7: { position: 1 } },
          }),
        ),
        item(1, question({ figures: [], images: [], solutionFigures: [], solutionImages: [] })),
      ],
      { figures: { dismissed: [], paths, placed: 1, total: 3, unplaced: [7] } },
    );

    // Admin picks Figure 7 onto question B and removes it from question A.
    const onB = updateItem(initial, 1, {
      parsed: {
        ...initial.items[1].parsed!,
        ...withSyncedFigures(initial.items[1].parsed!, [], [picture(7)], paths),
      },
    });
    const removedFromA = updateItem(onB, 0, {
      parsed: {
        ...onB.items[0].parsed!,
        ...withSyncedFigures(onB.items[0].parsed!, [], [], paths),
      },
    });

    expect(removedFromA.items[1].parsed).toMatchObject({ solutionFigures: [7], solutionImages: [picture(7)] });
    expect(removedFromA.items[0].parsed).toMatchObject({
      figures: [3],
      images: [],
      notes: ["Keep me."],
      placedFrom: undefined,
    });
    // Still attached on B, so it must not be flagged as loose.
    expect(looseFigures(removedFromA)).toEqual([]);
    // Moving Figure 7 later still cleans it off B.
    const movedToA = placeFigure(removedFromA, 7, 0, false);
    expect(movedToA.items[1].parsed).toMatchObject({ solutionFigures: [], solutionImages: [] });
    expect(movedToA.items[0].parsed).toMatchObject({ figures: [3, 7], images: [picture(7)] });
  });

  it("moves one figure without altering any other item's figures, images, solutionFigures, or solutionImages", () => {
    const paths = figureSet([1, 2, 3, 4, 5, 6, 7]);
    const before = data(
      [
        item(0, question({ figures: [1], images: [picture(1)], notes: ["We added Figure 1 here based on where it sits in the paper. Check it belongs; if not, use Move."] })),
        item(1, question({ figures: [2, 99], images: [picture(2)], solutionFigures: [3], solutionImages: [picture(3)] })),
        item(2, question({ type: "di_stimulus", figures: [4], images: [picture(4)], options: [], correctOptions: [] })),
        item(3, question({ parentPosition: 2, figures: [5], images: [picture(5)], notes: ["We moved Figure 5 here. The AI had attached it to Data Interpretation Q1, but in the paper it sits with this question. If that's wrong, use Move."], placedFrom: { 5: { position: 0 } } })),
        item(4, question({ figures: [6], images: [picture(6)], solutionFigures: [7], solutionImages: [picture(7)] })),
      ],
      { figures: { dismissed: [], paths, placed: 7, total: 7, unplaced: [] } },
    );
    const snap = structuredClone(before.items);
    const after = placeFigure(before, 5, 2, false);
    for (const pos of [0, 1, 4]) {
      expect(after.items[pos].parsed).toEqual(snap[pos].parsed);
    }
    expect(after.items[2].parsed?.figures).toEqual([4, 5]);
    expect(after.items[2].parsed?.images).toEqual([picture(4), picture(5)]);
    expect(after.items[3].parsed?.figures).toEqual([]);
    expect(after.items[3].parsed?.images).toEqual([]);
  });

  it("keeps another figure's image when two figure numbers share the same storage path", () => {
    const shared = picture(10);
    const paths = { 1: shared, 2: shared, 3: picture(3) };
    const before = data(
      [
        item(0, question({ figures: [1], images: [shared] })),
        item(1, question({ figures: [2], images: [shared] })),
        item(2, question({ figures: [3], images: [picture(3)] })),
      ],
      { figures: { dismissed: [], paths, placed: 3, total: 3, unplaced: [] } },
    );
    const snap = structuredClone(before.items);

    const moved = placeFigure(before, 1, 2, false);
    expect(moved.items[0].parsed).toMatchObject({ figures: [], images: [] });
    expect(moved.items[1].parsed).toEqual(snap[1].parsed);
    expect(moved.items[2].parsed).toMatchObject({ figures: [3, 1], images: [picture(3), shared] });

    // Moving figure 1 into item 1's solution must not strip item 1's figure 2 image.
    const toSolution = placeFigure(before, 1, 1, true);
    expect(toSolution.items[1].parsed).toMatchObject({
      figures: [2],
      images: [shared],
      solutionFigures: [1],
      solutionImages: [shared],
    });

    // Saving item 1 in the editor with its own figure 2 unchanged must not inject figure 1.
    const saved = updateItem(before, 1, {
      parsed: {
        ...before.items[1].parsed!,
        ...withSyncedFigures(before.items[1].parsed!, [shared], [], paths),
      },
    });
    expect(saved.items[1].parsed?.figures).toEqual([2]);
    expect(saved.items[0].parsed).toEqual(snap[0].parsed);
    expect(saved.items[2].parsed).toEqual(snap[2].parsed);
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
    const applied = applyMissingAnswers(paper, { marks: "", sectionlessSection: "", unknownSections: { Quants: { kind: "under", section: "Quantitative Aptitude" } } });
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

describe("paper structure", () => {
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
    const oneSection = () => data(paper().items.map((entry) => item(entry.position, { ...entry.parsed!, sectionName: "DI" })));
    expect(order(moveItem(oneSection(), 1, -1))).toEqual([1, 2, 3, 0, 4]);
    expect(order(moveItem(moveItem(oneSection(), 4, -1), 4, -1))).toEqual([4, 0, 1, 2, 3]);
  });

  it("never moves past the first or last place of a section", () => {
    const value = paper();
    expect(moveItem(value, 0, -1)).toBe(value);
    expect(moveItem(value, 4, 1)).toBe(value);
    expect(moveItem(value, 1, -1)).toBe(value);
    expect(moveItem(value, 1, 1)).toBe(value);
    expect(placeItem(value, 0, 2)).toBe(value);
    // 0 and 4 are one section either side of the set.
    expect(order(moveItem(value, 4, -1))).toEqual([4, 0, 1, 2, 3]);
    expect(order(placeItem(value, 0, 4))).toEqual([1, 2, 3, 4, 0]);
  });

  const sectioned = () =>
    data([
      item(0, question({ sectionName: "A" })),
      item(1, question({ sectionName: "A" })),
      item(2, question({ sectionName: "B" })),
      item(3, question({ sectionName: "B" })),
    ]);

  it("puts a question that changes section at the end of that section", () => {
    const moved = moveToSection(sectioned(), 0, "B");
    expect(order(moved)).toEqual([1, 2, 3, 0]);
    expect(moved.items[0]).toMatchObject({ parsed: { sectionName: "B" }, seen: true });
    expect(order(moveToSection(sectioned(), 3, "A"))).toEqual([0, 1, 3, 2]);
    expect(order(moveToSection(sectioned(), 0, "New"))).toEqual([1, 2, 3, 0]);
  });

  it("takes a set's questions with it to another section", () => {
    const moved = moveToSection(paper(), 1, "Quantitative Aptitude");
    expect(order(moved)).toEqual([0, 4, 1, 2, 3]);
    expect(moved.items.slice(1, 4).map((entry) => entry.parsed?.sectionName)).toEqual(Array(3).fill("Quantitative Aptitude"));
  });

  it("lets a question leave its set and stay after it, even after a reorder", () => {
    const moved = setParent(moveItem(paper(), 4, -1), 2, null);
    expect(order(moved)).toEqual([4, 0, 1, 3, 2]);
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

describe("current question numbers", () => {
  const paper = () => {
    const items = [
      item(0, question()),
      item(1, question(), { skipped: true }),
      item(2, question({ type: "di_stimulus", sectionName: "DI" })),
      item(3, question({ parentPosition: 2, sectionName: "DI" })),
    ];
    const labels = labelPaperItems(items);
    return data(items.map((entry, index) => ({ ...entry, label: labels[index] })));
  };

  it("match the paper's own when the order is untouched", () => {
    const value = paper();
    const labels = currentLabels(value);
    for (const entry of value.items) {
      expect(labels.get(entry.position)).toBe(entry.label);
      expect(paperNumberNote(entry, labels.get(entry.position)!)).toBeNull();
    }
  });

  it("follow a move, counting questions but not passages, and say where the paper had it", () => {
    const value = moveItem(paper(), 1, -1);
    const labels = currentLabels(value);
    expect(labels.get(1)).toBe("Quantitative Aptitude, Q1 (1st overall)");
    expect(labels.get(0)).toBe("Quantitative Aptitude, Q2 (2nd overall)");
    expect(labels.get(3)).toBe("DI, Q1 (3rd overall)");
    expect(paperNumberNote(value.items[1], labels.get(1)!)).toBe("Q2 in the paper");
    expect(paperNumberNote(value.items[3], labels.get(3)!)).toBeNull();
  });
});

describe("moving a placed picture", () => {
  it("marks the source question as looked at after movePlacedFigure unless another note remains", () => {
    const paths = { 1: "org/1/questions/fig-1.png", 2: "org/1/questions/fig-2.png", 3: "org/1/questions/fig-3.png" };
    const base = data(
      [
        item(0, question({ figures: [1], images: [paths[1]], notes: ["We moved Figure 1 here. The AI had attached it to Quantitative Aptitude Q2, but in the paper it sits with this question. If that's wrong, use Move."], placedFrom: { 1: { position: 1 } } })),
        item(1, question({ figures: [], images: [] })),
        item(2, question({ figures: [2, 3], images: [paths[2], paths[3]], notes: ["We moved Figure 2 here. The AI had attached it to Quantitative Aptitude Q2, but in the paper it sits with this question. If that's wrong, use Move.", "We added Figure 3 here based on where it sits in the paper. Check it belongs; if not, use Move."] })),
        item(3, question({ figures: [], images: [] })),
      ],
      { figures: { dismissed: [], paths, placed: 3, total: 3, unplaced: [] } },
    );

    const movedOne = movePlacedFigure(base, 1, 0, 1, false);
    expect(movedOne.items[0].seen).toBe(true);
    // Unrelated items untouched.
    expect(movedOne.items[2].parsed).toEqual(base.items[2].parsed);
    expect(movedOne.items[3].parsed).toEqual(base.items[3].parsed);

    // Chained move back and forth keeps item 3 untouched.
    const movedAgain = movePlacedFigure(movedOne, 1, 1, 0, false);
    expect(movedAgain.items[0].parsed?.images).toEqual([paths[1]]);
    expect(movedAgain.items[1].parsed?.images).toEqual([]);
    expect(movedAgain.items[2].parsed).toEqual(base.items[2].parsed);

    // When another figure note remains on item 2, do NOT set seen: true.
    const movedFromMulti = movePlacedFigure(base, 2, 2, 3, false);
    expect(movedFromMulti.items[2].seen).toBeUndefined();
    expect(paperFlags(movedFromMulti, 1).some(({ item: entry }) => entry.position === 2)).toBe(true);
    expect(movedFromMulti.items[2].parsed?.images).toEqual([paths[3]]);
  });
});

describe("topQuestionIds", () => {
  // Question id -> its place in the paper. 12 is a sub-question of set 11.
  const positionOf = new Map([[10, 0], [11, 1], [12, 2], [13, 3]]);
  const links = [{ id: 13, parent_id: null }, { id: 12, parent_id: 11 }, { id: 11, parent_id: null }, { id: 10, parent_id: null }];

  it("keeps the paper's order when the admin moved nothing", () => {
    expect(topQuestionIds(links, positionOf, undefined)).toEqual([10, 11, 13]);
  });

  it("follows the admin's order, then the paper's for anything it does not name", () => {
    expect(topQuestionIds(links, positionOf, [3, 0, 1])).toEqual([13, 10, 11]);
    expect(topQuestionIds(links, positionOf, [3])).toEqual([13, 10, 11]);
  });

  it("counts a sub-question on its own when its set is not in this paper", () => {
    expect(topQuestionIds([{ id: 12, parent_id: 99 }, { id: 10, parent_id: null }], positionOf, [])).toEqual([10, 12]);
  });
});

describe("what needs the admin", () => {
  const bank = (differs: Array<"answer" | "picture">) => ({
    kind: "possible" as const,
    candidates: [{ differs, questionId: 7, sameText: true, similarity: 1, source: "bank" as const }],
  });
  const paper = () =>
    data(
      [
        item(0, question({ duplicate: bank([]) })),
        item(1, question({ duplicate: bank(["answer"]) })),
        item(2, question({ duplicate: bank(["picture"]) })),
        item(3, question({ correctOptions: [] })),
        item(4, question()),
        item(5, question({ correctOptions: [] }), { skipped: true }),
      ],
      { figures: { dismissed: [], paths: { 4: "org/1/questions/fig-4.png" }, placed: 0, total: 1, unplaced: [4] } },
    );

  it("is one list: flagged questions, then pictures not placed", () => {
    expect(toLookAt(paper(), 1)).toEqual([0, 1, 2, 3, -4]);
    expect(toLookAt(data([item(0, question())]), 1)).toEqual([]);
  });

  it("offers the one button only for the same answer and the same picture", () => {
    expect(exactMatches(paper(), 1)).toEqual([{ position: 0, questionId: 7 }]);
    const linked = updateItem(paper(), 0, { decision: { kind: "link", questionId: 7 } });
    expect(exactMatches(linked, 1)).toEqual([]);
    expect(toLookAt(linked, 1)).toEqual([1, 2, 3, -4]);
  });

  it("stops being exact once the question is edited, and a set follows its questions", () => {
    const edited = updateItem(paper(), 0, { parsed: { ...paper().items[0].parsed!, correctOptions: [0] } });
    expect(exactMatches(edited, 1)).toEqual([]);
    const set = data([
      item(0, question({ duplicate: bank([]), options: [], type: "di_stimulus" })),
      item(1, question({ parentPosition: 0 })),
    ]);
    expect(exactMatches(set, 1)).toEqual([{ position: 0, questionId: 7 }]);
    expect(exactMatches(updateItem(set, 1, { parsed: { ...set.items[1].parsed!, body: "What is 2 + 3?" } }), 1)).toEqual([]);
    const without = updateItem(set, 1, { skipped: true });
    expect(exactMatches(without, 1)).toEqual([]);
    const linked = linkToBank(without, 0, 7);
    expect(linked.items[1].skipped).toBe(false);
    expect(inLinkedSet(linked, linked.items[1])).toBe(true);
  });

  it("asks about a paper staged before differences were recorded", () => {
    const old = data([item(0, question({ duplicate: { kind: "possible", candidates: [{ questionId: 7, sameText: true, similarity: 1, source: "bank" }] } }))]);
    expect(exactMatches(old, 1)).toEqual([]);
  });
});

describe("what the paper did not state", () => {
  const bare = () =>
    data([
      item(0, question({ marks: "", sectionName: "" })),
      item(1, question({ marks: "", sectionName: "Verbal" })),
    ]);

  it("is filled in with 1 mark and kept on show, but a section is never guessed", () => {
    const filled = fillDefaults(bare());
    expect(filled.items.map((entry) => [entry.parsed?.marks, entry.parsed?.sectionName])).toEqual([["1", ""], ["1", "Verbal"]]);
    expect(toLookAt(filled, 1)).toEqual([0]);
    expect(filled.newSections).toEqual(["Verbal"]);
    expect(filled.filled).toEqual({
      marks: { at: [0, 1], value: "1" },
      section: { at: [0], value: "" },
      unknown: [{ at: [1], name: "Verbal", under: "" }],
    });
    const chosen = changeFilled(filled, { section: "Quantitative Aptitude" });
    expect(chosen.items[0].parsed?.sectionName).toBe("Quantitative Aptitude");
    expect(toLookAt(chosen, 1)).toEqual([]);
    expect(fillDefaults(chosen)).toBe(chosen);
    const complete = data([item(0, question())]);
    expect(fillDefaults(complete)).toBe(complete);
  });

  it("files both spellings of one section together", () => {
    const filled = fillDefaults(data([item(0, question({ sectionName: "Verbal" })), item(1, question({ sectionName: "VERBAL " }))]));
    expect(filled.newSections).toEqual(["Verbal"]);
    const under = changeFilled(filled, { under: "Logical Reasoning", unknown: "Verbal" });
    expect(under.items.map((entry) => entry.parsed?.sectionName)).toEqual(["Logical Reasoning", "Logical Reasoning"]);
    expect(under.newSections).toEqual([]);
  });

  it("changes where it was filled, but not a question the admin has since edited", () => {
    const filled = fillDefaults(bare());
    const own = updateItem(filled, 1, { parsed: { ...filled.items[1].parsed!, marks: "5" } });
    expect(changeFilled(own, { marks: "2" }).items.map((entry) => entry.parsed?.marks)).toEqual(["2", "5"]);
    const under = changeFilled(filled, { under: "Logical Reasoning", unknown: "Verbal" });
    expect(under.items[1].parsed?.sectionName).toBe("Logical Reasoning");
    expect(under.newSections).toEqual([]);
    const back = changeFilled(under, { under: "", unknown: "Verbal" });
    expect(back.items[1].parsed?.sectionName).toBe("Verbal");
    expect(back.newSections).toEqual(["Verbal"]);
  });
});

describe("the check against the paper", () => {
  it("leaves out questions that use the bank's copy", () => {
    const paper = data([item(0, question({ body: "What is 2 + 9?" }))], { sourceText: "Q1. What is 2 + 2?\n(a) 3\n(b) 4" });
    expect(paperCheckSummary(paper)?.total).toBe(1);
    expect(paperCheckSummary(linkToBank(paper, 0, 7))).toMatchObject({ differ: 0, total: 0 });
  });
});
