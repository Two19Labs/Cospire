import { describe, expect, it } from "vitest";

import { inkBox } from "./original-document";
import { printedLines, regionsOf } from "./printed-lines";

const text = (str: string, y: number) => ({ eol: true, size: 10, str, y });

describe("printedLines", () => {
  it("puts a picture standing on its number's line after the number", () => {
    const lines = printedLines([{ images: [{ bottom: 401, key: "a", left: 0, top: 600 }], items: [text("Solutions", 700), text("1.", 400), text("2.", 300)] }]);
    expect(lines.map((line) => line.text)).toEqual(["Solutions", "1.", "[[figure:1]]", "2."]);
    expect(lines[1].top).toBe(600);
  });

  it("does the same when the picture dips just below the number", () => {
    const lines = printedLines([{ images: [{ bottom: 298, key: "a", left: 0, top: 380 }], items: [text("1.", 400), text("2.", 300)] }]);
    expect(lines.map((line) => line.text)).toEqual(["1.", "2.", "[[figure:1]]"]);
    expect(regionsOf(lines, { from: 0, to: 1 })[0].bottom).toBeGreaterThanOrEqual(380);
  });

  it("leaves a picture in a paragraph of its own before the next line", () => {
    const lines = printedLines([{ images: [{ bottom: 420, key: "a", left: 0, top: 600 }], items: [text("Q1.", 700), text("Q2.", 400)] }]);
    expect(lines.map((line) => line.text)).toEqual(["Q1.", "[[figure:1]]", "Q2."]);
  });
});

describe("regionsOf", () => {
  it("runs to the next piece, and across a page break to the page's edges", () => {
    const lines = printedLines([
      { images: [], items: [text("Q1.", 700), text("body", 680), text("Q2.", 500), text("starts", 480)] },
      { images: [], items: [text("ends", 780), text("Q3.", 700)] },
    ]);
    expect(regionsOf(lines, { from: 0, to: 2 })).toEqual([{ bottom: 510, page: 1, top: 710 }]);
    expect(regionsOf(lines, { from: 2, to: 5 })).toEqual([
      { bottom: null, page: 1, top: 510 },
      { bottom: 710, page: 2, top: null },
    ]);
  });
});

describe("inkBox", () => {
  it("finds what is not white, and nothing on a blank page", () => {
    const pixels = new Uint8ClampedArray(4 * 4 * 4).fill(255);
    expect(inkBox(pixels, 4, 4)).toBeNull();
    pixels.fill(0, (2 * 4 + 1) * 4, (2 * 4 + 2) * 4);
    expect(inkBox(pixels, 4, 4)).toEqual({ bottom: 2, left: 1, right: 1, top: 2 });
  });
});
