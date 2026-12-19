import { describe, expect, it } from "vitest";

import { labelPaperItems, type StagedQuestion } from "./import-spec";
import { emptyMissingAnswers } from "./missing-details";
import {
  applyMissingAnswers,
  defaultPaperSettings,
  paperFlags,
  paperSections,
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
