import { describe, expect, it } from "vitest";

import { blocksOf, piecesOf } from "./rich-text";

const tables = (text: string) => blocksOf(text).flatMap((block) => (block.kind === "table" ? [block.rows] : []));
const fractions = (text: string) =>
  piecesOf(text).flatMap((piece) => (typeof piece === "string" ? [] : [`${piece.num}|${piece.den}`]));
const whole = (text: string) =>
  piecesOf(text)
    .map((piece) => (typeof piece === "string" ? piece : piece.open + piece.num + piece.mid + piece.den + piece.close))
    .join("");

describe("blocksOf", () => {
  it("draws a table and keeps the text round it", () => {
    expect(blocksOf("Study this.\nGame | Girls | Seniors\nHockey | 0.55 | not given\nHow many?")).toEqual([
      { kind: "text", text: "Study this." },
      { kind: "table", rows: [["Game", "Girls", "Seniors"], ["Hockey", "0.55", "not given"]] },
      { kind: "text", text: "How many?" },
    ]);
  });

  it("keeps an empty first header cell, sums in cells and a two-line table", () => {
    expect(tables("| Wear glasses | Do not wear glasses\nGirls | 18 | 12")).toEqual([
      [["", "Wear glasses", "Do not wear glasses"], ["Girls", "18", "12"]],
    ]);
    expect(tables("Item | Total\nSales | 30 × 12 = 360")[0][1]).toEqual(["Sales", "30 × 12 = 360"]);
    expect(tables("Course | Science | Commerce\nGirls | 40% | 50%")).toHaveLength(1);
  });

  it("drops a border of outer pipes", () => {
    expect(tables("| a | b |\n| 1 | 2 |")).toEqual([[["a", "b"], ["1", "2"]]]);
  });

  it("leaves absolute values, lone lines and uneven lines as text", () => {
    for (const text of [
      "f(x) = |x² − 4|",
      "The | | sign flips that part",
      "a | b",
      "|x| = 3\n|y| = 4",
      "a | b\nc | d | e",
    ]) {
      expect(blocksOf(text)).toEqual([{ kind: "text", text }]);
    }
  });

  it("keeps line breaks exactly", () => {
    expect(blocksOf("One\n\nTwo\r\nThree")).toEqual([{ kind: "text", text: "One\n\nTwo\nThree" }]);
  });
});

describe("piecesOf", () => {
  it("finds number and bracketed fractions", () => {
    expect(fractions("120/30 and 5/8 × 4/7 = 20/56.")).toEqual(["120|30", "5|8", "4|7", "20|56"]);
    expect(fractions("(9 × 8 × 7)/(3 × 2 × 1)")).toEqual(["9 × 8 × 7|3 × 2 × 1"]);
    expect(fractions("(x + 3)/(x − 2)")).toEqual(["x + 3|x − 2"]);
  });

  it("leaves dates, units, words and unsure cases alone", () => {
    for (const text of ["29/12/2026", "km/h", "and/or", "x^2/4", "f(x)/(x − 2)", "(a)/(b)²", "(yes)/(no)", "1/x", "Q1/2"]) {
      expect(fractions(text)).toEqual([]);
    }
  });

  it("loses no character", () => {
    for (const text of ["Half is 1/2, so (x + 1)/(2) = 3/4 km/h on 29/12/2026", "no fraction"]) {
      expect(whole(text)).toBe(text);
    }
  });
});
