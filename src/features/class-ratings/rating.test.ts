import { describe, expect, it } from "vitest";

import { maxComment, parseRating } from "./rating";

describe("parseRating", () => {
  it("takes one to five stars, with or without a comment", () => {
    expect(parseRating("4", "  Good examples \r\n")).toEqual({ comment: "Good examples", stars: 4 });
    expect(parseRating("1", "   ")).toEqual({ comment: null, stars: 1 });
    expect(parseRating("5", null)).toEqual({ comment: null, stars: 5 });
  });

  it("refuses anything else", () => {
    for (const stars of [null, "", "0", "6", "4.5", "four"]) expect(parseRating(stars, "")).toBeNull();
    expect(parseRating("3", "a".repeat(maxComment + 1))).toBeNull();
  });
});
