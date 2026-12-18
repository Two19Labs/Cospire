import { describe, expect, it } from "vitest";

import { neighbours, statusLabel, type ViewerQuestion } from "./question-viewer-types";

const first: ViewerQuestion = {
  id: 42,
  number: 1,
  body: "Question one",
  imageUrls: [],
  options: [],
  type: "numerical",
  status: "ok",
  answer: "42",
  solution: "",
  solutionImageUrls: [],
};
const second = { ...first, id: 11, number: 2, body: "Question two" };
const third = { ...first, id: 30, number: 3, body: "Question three" };
const questions = [first, second, third];

describe("neighbours", () => {
  it("uses paper order and identifies questions by ID", () => {
    expect(neighbours(questions, second.id)).toEqual({ previous: first, next: third });
  });

  it("stops at both ends of the section", () => {
    expect(neighbours(questions, first.id)).toEqual({ previous: null, next: second });
    expect(neighbours(questions, third.id)).toEqual({ previous: second, next: null });
    expect(neighbours([first], first.id)).toEqual({ previous: null, next: null });
  });

  it("returns no neighbours for an unknown question or empty section", () => {
    expect(neighbours(questions, 1)).toEqual({ previous: null, next: null });
    expect(neighbours([], first.id)).toEqual({ previous: null, next: null });
  });
});

it("describes each question status in words", () => {
  expect(statusLabel).toEqual({
    ok: "Answer set",
    "needs-answer": "Needs an answer",
    "figure-missing": "Figure missing",
  });
});
