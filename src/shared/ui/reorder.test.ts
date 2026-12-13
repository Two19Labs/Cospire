import { describe, expect, it } from "vitest";

import { moveBy, moveTo, sameOrder } from "./reorder";

describe("moveTo", () => {
  const ids = [1, 2, 3, 4];

  it("moves an item later", () => {
    expect(moveTo(ids, 1, 3)).toEqual([2, 3, 1, 4]);
    expect(moveTo(ids, 1, 4)).toEqual([2, 3, 4, 1]);
  });

  it("moves an item earlier", () => {
    expect(moveTo(ids, 4, 1)).toEqual([1, 4, 2, 3]);
    expect(moveTo(ids, 4, 0)).toEqual([4, 1, 2, 3]);
  });

  it("returns the same array when the slot is where the item already sits", () => {
    expect(moveTo(ids, 2, 1)).toBe(ids);
    expect(moveTo(ids, 2, 2)).toBe(ids);
  });

  it("ignores an unknown id and clamps the slot", () => {
    expect(moveTo(ids, 9, 0)).toBe(ids);
    expect(moveTo(ids, 1, 99)).toEqual([2, 3, 4, 1]);
    expect(moveTo(ids, 4, -5)).toEqual([4, 1, 2, 3]);
  });

  it("does not mutate its input", () => {
    moveTo(ids, 1, 4);
    expect(ids).toEqual([1, 2, 3, 4]);
  });
});

describe("moveBy", () => {
  it("swaps with the neighbour", () => {
    expect(moveBy([1, 2, 3], 2, 1)).toEqual([1, 3, 2]);
    expect(moveBy([1, 2, 3], 2, -1)).toEqual([2, 1, 3]);
  });

  it("stops at the ends", () => {
    const ids = [1, 2, 3];
    expect(moveBy(ids, 1, -1)).toBe(ids);
    expect(moveBy(ids, 3, 1)).toBe(ids);
  });
});

describe("sameOrder", () => {
  it("compares element by element", () => {
    expect(sameOrder([1, 2], [1, 2])).toBe(true);
    expect(sameOrder([1, 2], [2, 1])).toBe(false);
    expect(sameOrder([1], [1, 2])).toBe(false);
  });
});
