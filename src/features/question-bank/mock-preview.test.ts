import { describe, expect, it } from "vitest";

import { previewPaper, type PreviewRow } from "./mock-preview";

const row = (id: number, extra: Partial<PreviewRow> = {}): PreviewRow => ({
  body: `Question ${id}`, id, imageUrls: [], marks: 1, options: [], parentId: null, type: "mcq", ...extra,
});

describe("previewPaper", () => {
  it("numbers only answerable questions across sections and keeps a set's passage", () => {
    const paper = previewPaper(
      [
        { durationMinutes: 40, id: 5, marks: 3, paperIds: [1, 2], title: "QA" },
        { durationMinutes: null, id: 6, marks: null, paperIds: [3], title: "Verbal" },
      ],
      [row(1, { type: "di_stimulus" }), row(2, { parentId: 1 }), row(3, { marks: 2 })],
    );
    expect(paper.questions.map((question) => [question.number, question.id, question.marks, question.passageId])).toEqual([
      [1, 2, 3, 1],
      [2, 3, 2, null],
    ]);
    expect(Object.keys(paper.passages)).toEqual(["1"]);
    expect(paper.sections.map((section) => [section.state, section.sub])).toEqual([["open", "40 min"], ["open", ""]]);
  });
});
