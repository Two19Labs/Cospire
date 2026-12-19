import { describe, expect, it } from "vitest";

import {
  nextItemId,
  previousItemId,
  resolveSelectedItemId,
  subjectSequence,
} from "./subject-sequence";

const modules = [
  { id: 1, items: [{ id: 10 }, { id: 11 }] },
  { id: 2, items: [{ id: 12 }, { id: 13 }] },
];
const directItems = [{ id: 14 }];
const sequence = subjectSequence([...modules, { id: 3, items: [{ id: 15 }] }], directItems);

describe("subjectSequence", () => {
  it("flattens modules in order, then subject-level items", () => {
    expect(sequence.map((item) => item.id)).toEqual([10, 11, 12, 13, 15, 14]);
  });
});

describe("nextItemId", () => {
  it("moves to the next item, across module boundaries and into direct items", () => {
    expect(nextItemId(sequence, 10)).toBe(11);
    expect(nextItemId(sequence, 11)).toBe(12);
    expect(nextItemId(sequence, 13)).toBe(15);
    expect(nextItemId(sequence, 15)).toBe(14);
  });

  it("is null at the end, on an empty sequence and for an unknown id", () => {
    expect(nextItemId(sequence, 14)).toBeNull();
    expect(nextItemId([], 10)).toBeNull();
    expect(nextItemId(sequence, 99)).toBeNull();
  });

  it("crosses from the last item of one module to the first of the next", () => {
    expect(nextItemId(subjectSequence(modules, []), 11)).toBe(12);
  });
});

describe("previousItemId", () => {
  it("moves back across module boundaries", () => {
    expect(previousItemId(sequence, 12)).toBe(11);
    expect(previousItemId(sequence, 15)).toBe(13);
    expect(previousItemId(sequence, 14)).toBe(15);
  });

  it("is null at the start and for an unknown id", () => {
    expect(previousItemId(sequence, 10)).toBeNull();
    expect(previousItemId([], 10)).toBeNull();
    expect(previousItemId(sequence, 99)).toBeNull();
  });
});

describe("resolveSelectedItemId", () => {
  it("keeps a requested item that is in the subject", () => {
    expect(resolveSelectedItemId(sequence, 13)).toBe(13);
  });

  it("falls back to the first item for missing, unknown or empty input", () => {
    expect(resolveSelectedItemId(sequence, null)).toBe(10);
    expect(resolveSelectedItemId(sequence, 99)).toBe(10);
    expect(resolveSelectedItemId([], 10)).toBeNull();
    expect(resolveSelectedItemId([], null)).toBeNull();
  });
});
