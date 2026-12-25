import { beforeEach, describe, expect, it, vi } from "vitest";

import type { LineKind } from "./figure-anchors-types";
import { anchorFigures } from "./figure-anchors";
import type { PdfPageLayout, PdfPlacedImage, PdfTextItem } from "./pdf-text";

// The real classifier is built in parallel; these tests supply the exact
// contract kinds for the lines they use.
const kinds = vi.hoisted((): Map<string, LineKind> => new Map());

vi.mock("./line-kind", () => ({
  classifyLine: (text: string): LineKind => kinds.get(text.trim()) ?? { kind: "text" },
}));

const item = (text: string, y: number): PdfTextItem => ({ eol: true, str: text, y });
const lines = (...rows: [string, number][]): PdfTextItem[] => rows.map(([text, y]) => item(text, y));
const image = (key: string, top: number, bottom: number, left = 0): PdfPlacedImage => ({
  bottom,
  key,
  left,
  top,
});
const page = (items: PdfTextItem[], images: PdfPlacedImage[] = []): PdfPageLayout => ({ images, items });

function say(text: string, kind: LineKind): string {
  kinds.set(text, kind);
  return text;
}

beforeEach(() => {
  kinds.clear();
});

describe("anchorFigures", () => {
  it("matches a tall solutions picture with the number printed beside its middle", () => {
    const heading = say("LOGICAL REASONING", { kind: "heading", section: "Logical Reasoning" });
    const first = say("1.", { kind: "label", number: 1, solution: false });
    const second = say("2.", { kind: "label", number: 2, solution: false });

    // The lines arrive out of reading order; geometry alone decides.
    const pages = [
      page(lines([heading, 780])),
      page(
        lines([second, 260], [first, 560], [heading, 800]),
        [image("compass", 700, 400), image("map", 380, 180)],
      ),
    ];

    expect(anchorFigures(pages, ["compass", "map"])).toEqual([
      { n: 1, number: 1, part: "solution", section: "Logical Reasoning", set: false },
      { n: 2, number: 2, part: "solution", section: "Logical Reasoning", set: false },
    ]);
  });

  it("anchors a picture below Q4 to Q4 on the same page", () => {
    const heading = say("QUANTS", { kind: "heading", section: "Quantitative Aptitude" });
    const q3 = say("Q3. Ratio problem", { kind: "label", number: 3, solution: false });
    const q4 = say("Q4. Area problem", { kind: "label", number: 4, solution: false });

    const pages = [
      page(
        lines([heading, 800], [q3, 720], [q4, 620], ["Find the area.", 400]),
        [image("diagram", 580, 400)],
      ),
    ];

    expect(anchorFigures(pages, ["diagram"])).toEqual([
      { n: 1, number: 4, part: "question", section: "Quantitative Aptitude", set: false },
    ]);
  });

  it("puts a chart below a directions line in that set block", () => {
    const heading = say("Data Interpretation", { kind: "heading", section: "Data Interpretation" });
    const directions = say("Directions for questions 11 to 14:", {
      kind: "directions",
      first: 11,
      last: 14,
    });
    const q11 = say("11. What is the total?", { kind: "label", number: 11, solution: false });

    const pages = [
      page(
        lines([heading, 800], [directions, 740], ["The chart shows sales.", 710], [q11, 400]),
        [image("chart", 700, 450)],
      ),
    ];

    expect(anchorFigures(pages, ["chart"])).toEqual([
      { n: 1, number: 11, part: "question", section: "Data Interpretation", set: true },
    ]);
  });

  it("keeps a picture at the top of the next page in the block left open", () => {
    const heading = say("QUANTS", { kind: "heading", section: "Quantitative Aptitude" });
    const q7 = say("Q7. Factorise", { kind: "label", number: 7, solution: false });
    const q8 = say("Q8. Simplify", { kind: "label", number: 8, solution: false });

    const pages = [
      page(lines([heading, 800], [q7, 760], ["Factorise the expression.", 700])),
      page(
        lines([q8, 300]),
        [image("continuation", 780, 500), image("next", 250, 100)],
      ),
    ];

    expect(anchorFigures(pages, ["continuation", "next"])).toEqual([
      { n: 1, number: 7, part: "question", section: "Quantitative Aptitude", set: false },
      { n: 2, number: 8, part: "question", section: "Quantitative Aptitude", set: false },
    ]);
  });

  it("leaves a cover picture before any heading or label unnumbered", () => {
    const heading = say("QUANTS", { kind: "heading", section: "Quantitative Aptitude" });
    const pages = [
      page(
        lines(["MU MOCK 2", 720], [heading, 400]),
        [image("cover", 800, 600)],
      ),
    ];

    expect(anchorFigures(pages, ["cover"])).toEqual([
      { n: 1, number: null, part: "question", section: null, set: false },
    ]);
  });

  it("stays in the solutions after a solutions line, even under a new heading", () => {
    const quants = say("QUANTS", { kind: "heading", section: "Quantitative Aptitude" });
    const q1 = say("Q1. First", { kind: "label", number: 1, solution: false });
    const solutions = say("Solutions", { kind: "solutions" });
    const sol1 = say("1. Work through", { kind: "label", number: 1, solution: false });
    const verbal = say("VERBAL", { kind: "heading", section: "Verbal Ability" });
    const q2 = say("Q2. Second", { kind: "label", number: 2, solution: false });

    const pages = [
      page(
        lines([quants, 800], [q1, 760], [solutions, 700], [sol1, 650], [verbal, 400], [q2, 350]),
        [image("q1-pic", 740, 710), image("sol-pic", 600, 450), image("verbal-pic", 300, 200)],
      ),
    ];

    expect(anchorFigures(pages, ["q1-pic", "sol-pic", "verbal-pic"])).toEqual([
      { n: 1, number: 1, part: "question", section: "Quantitative Aptitude", set: false },
      { n: 2, number: 1, part: "solution", section: "Quantitative Aptitude", set: false },
      { n: 3, number: 2, part: "solution", section: "Verbal Ability", set: false },
    ]);
  });

  it("does not give a picture under the Solutions line to the last question", () => {
    const q9 = say("Q9. Last question", { kind: "label", number: 9, solution: false });
    const solutions = say("Solutions", { kind: "solutions" });
    const pages = [page(lines([q9, 800], [solutions, 700]), [image("after", 680, 500)])];

    expect(anchorFigures(pages, ["after"])).toEqual([{ n: 1, number: null, part: "solution", section: "#1", set: false }]);
  });

  it("moves to the next section's solutions when the solutions line repeats and numbering restarts", () => {
    const quants = say("QUANTS", { kind: "heading", section: "Quantitative Aptitude" });
    const logic = say("LR", { kind: "heading", section: "Logical Reasoning" });
    const q1 = say("Q1.", { kind: "label", number: 1, solution: false });
    const q2 = say("Q2.", { kind: "label", number: 2, solution: false });
    const key = say("Answer key", { kind: "solutions" });
    const solutions = say("Solutions", { kind: "solutions" });
    const pages = [
      page(lines([quants, 800], [q1, 760], [logic, 700], [q1, 650])),
      page(lines([key, 800], [solutions, 780], [q1, 700], [q2, 600]), [image("a", 690, 610)]),
      page(lines([solutions, 800], [q2, 700]), [image("header", 690, 610)]),
      page(lines([key, 800], [solutions, 780], [q1, 700]), [image("b", 690, 610)]),
    ];
    expect(anchorFigures(pages, ["a", "header", "b"]).map(({ number, part, section }) => [section, part, number])).toEqual([
      ["Quantitative Aptitude", "solution", 1],
      ["Quantitative Aptitude", "solution", 2],
      ["Logical Reasoning", "solution", 1],
    ]);
  });

  it("makes a block a solution block when its label says so", () => {
    const heading = say("QUANTS", { kind: "heading", section: "Quantitative Aptitude" });
    const sol = say("Sol 14.", { kind: "label", number: 14, solution: true });
    const pages = [page(lines([heading, 800], [sol, 760]), [image("worked", 720, 600)])];

    expect(anchorFigures(pages, ["worked"])).toEqual([
      { n: 1, number: 14, part: "solution", section: "Quantitative Aptitude", set: false },
    ]);
  });

  it("takes the topmost label when several lie beside one picture", () => {
    const heading = say("QUANTS", { kind: "heading", section: "Quantitative Aptitude" });
    const first = say("1. Top", { kind: "label", number: 1, solution: false });
    const second = say("2. Bottom", { kind: "label", number: 2, solution: false });
    const pages = [
      page(lines([heading, 800], [first, 620], [second, 500]), [image("tall", 700, 400)]),
    ];

    expect(anchorFigures(pages, ["tall"])).toEqual([
      { n: 1, number: 1, part: "question", section: "Quantitative Aptitude", set: false },
    ]);
  });

  it("gives a picture up to four units of slack beside a label", () => {
    const heading = say("QUANTS", { kind: "heading", section: "Quantitative Aptitude" });
    const q4 = say("Q4. Diagram", { kind: "label", number: 4, solution: false });
    const pages = [page(lines([heading, 800], [q4, 396]), [image("picture", 500, 400)])];

    expect(anchorFigures(pages, ["picture"])).toEqual([
      { n: 1, number: 4, part: "question", section: "Quantitative Aptitude", set: false },
    ]);
  });

  it("defaults a key not found in any page", () => {
    expect(anchorFigures([page([])], ["missing"])).toEqual([
      { n: 1, number: null, part: "question", section: null, set: false },
    ]);
  });
});

describe("anchorFigures: running headers", () => {
  it("ignores an unknown capitals line repeated on each page", () => {
    const header = say("MOCK TEST SERIES", { kind: "heading", section: "MOCK TEST SERIES" });
    const quants = say("QUANTS", { kind: "heading", section: "Quantitative Aptitude" });
    const q1 = say("Q1. First", { kind: "label", number: 1, solution: false });
    const pages = [page(lines([header, 820], [quants, 800], [q1, 760]), []), page(lines([header, 820]), [image("pic", 700, 600)])];

    expect(anchorFigures(pages, ["pic"])).toEqual([{ n: 1, number: 1, part: "question", section: "Quantitative Aptitude", set: false }]);
  });
});

describe("anchorFigures after a solution's answer line", () => {
  it("gives a picture below a carried-over solution's answer to the next solution (MU Mock 2, Figure 22)", () => {
    const solutions = say("DI SOLUTIONS", { kind: "solutions", section: "Data Interpretation" });
    const q4 = say("Question 4:", { kind: "label", number: 4, solution: false });
    const answer4 = say("Correct option: (a) $1280", { kind: "text" });
    const q5 = say("Question 5:", { kind: "label", number: 5, solution: false });
    const pages = [
      page(lines([solutions, 780], [q4, 200])),
      page(lines([answer4, 632], [q5, 376]), [image("graph", 578, 408)]),
    ];
    expect(anchorFigures(pages, ["graph"])).toEqual([
      { n: 1, number: 5, part: "solution", section: "Data Interpretation", set: false },
    ]);
  });

  it("keeps a picture above the answer line with its own solution", () => {
    const solutions = say("DI SOLUTIONS", { kind: "solutions", section: "Data Interpretation" });
    const q4 = say("Question 4:", { kind: "label", number: 4, solution: false });
    const answer4 = say("Correct option: (a) $1280", { kind: "text" });
    const q5 = say("Question 5:", { kind: "label", number: 5, solution: false });
    const pages = [page(lines([solutions, 780], [q4, 700], [answer4, 300], [q5, 200]), [image("working", 650, 400)])];
    expect(anchorFigures(pages, ["working"])[0].number).toBe(4);
  });
});
