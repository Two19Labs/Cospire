import { describe, expect, it } from "vitest";

import { previewTotal } from "./preview-total";

describe("previewTotal", () => {
  it("weights each score out of 10 into a figure out of 100", () => {
    expect(
      previewTotal([
        { score: 8, weight: 20 },
        { score: 7, weight: 40 },
        { score: 7.5, weight: 30 },
        { score: 8.5, weight: 10 },
      ]),
    ).toBe(75);
  });

  it("rounds to one decimal, as the database does", () => {
    expect(previewTotal([{ score: 7.34, weight: 10 }])).toBe(7.3);
  });

  it("lets an unscored part contribute nothing and shows no total until one part is scored", () => {
    expect(previewTotal([{ score: null, weight: 50 }, { score: 6, weight: 50 }])).toBe(30);
    expect(previewTotal([{ score: null, weight: 100 }])).toBeNull();
  });

  it("keeps a typed score inside 0 to 10", () => {
    expect(previewTotal([{ score: 14, weight: 100 }])).toBe(100);
    expect(previewTotal([{ score: -2, weight: 100 }])).toBe(0);
  });
});
