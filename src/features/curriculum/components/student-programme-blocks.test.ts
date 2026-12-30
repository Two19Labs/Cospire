import { describe, expect, it } from "vitest";

import { blockAction, firstModules, moduleFinished } from "./student-programme-blocks";

describe("blockAction", () => {
  it("says Start, Continue or Review from the progress", () => {
    expect(blockAction(0, 5)).toBe("Start");
    expect(blockAction(3, 5)).toBe("Continue");
    expect(blockAction(5, 5)).toBe("Review");
    expect(blockAction(0, 0)).toBe("Start");
  });
});

describe("firstModules", () => {
  it("shows the first six and counts the rest", () => {
    const modules = Array.from({ length: 10 }, (_, index) => index + 1);
    expect(firstModules(modules)).toEqual({ more: 4, shown: [1, 2, 3, 4, 5, 6] });
    expect(firstModules([1, 2])).toEqual({ more: 0, shown: [1, 2] });
  });
});

describe("moduleFinished", () => {
  it("ticks only a module with items, all done", () => {
    expect(moduleFinished({ complete: 3, total: 3 })).toBe(true);
    expect(moduleFinished({ complete: 2, total: 3 })).toBe(false);
    expect(moduleFinished({ complete: 0, total: 0 })).toBe(false);
  });
});
