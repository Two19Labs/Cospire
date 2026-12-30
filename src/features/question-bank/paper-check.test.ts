import { describe, expect, it } from "vitest";

import { labelPaperItems, type StagedQuestion } from "./import-spec";
import { checkPaper, locateItems, missedQuestions, paperLines, type CheckItem } from "./paper-check";
import { moveToSection, paperCheckSummary, paperFlag, type PaperData, type PaperItem } from "./paper-import";
import { locatePaper, withPictureAbove } from "./paper-locate";

// An invented paper: questions first, solutions after, a set with a chart.
const paper = `Sample Mock
Section 1: Maths (2 questions)
Q1. (Easy) A gardener plants 12 rows of 15 tulips each. How many tulips are planted in total?
(A) 170
(B) 180
(C) 190
(D) 200
Q2. (Medium) A tank holds 240 litres and drains at 8 litres every minute. How long until it is empty?
(A) 20 minutes
(B) 25 minutes
(C) 30 minutes
(D) 35 minutes
Section 2: Data Interpretation (2 questions)
Directions for Questions 1 to 2: The bar graph shows visitors to a small museum over three months.
[[figure:1]]
Q1. (Easy) In which month did the museum receive the most visitors of all?
(A) June
(B) July
(C) August
(D) None
Q2. (Hard) By how many did the visitors in July exceed the visitors in June?
(A) 10
(B) 20
(C) 30
(D) 40
Solutions
Section 1: Maths
Q1.
Multiply the rows by the tulips in each row to get 12 times 15.
Answer: (B) 180
Q2.
Divide the volume by the rate, which gives 240 over 8.
Minute Left Gone Rate Start End Total Check
Answer: (C) 30 minutes
Section 2: Data Interpretation
Q1.
[[figure:2]]
Answer: (B) July
Q2.
Subtract the June bar from the July bar to find the difference.
Answer: (B) 20`;

function question(patch: Partial<StagedQuestion>): StagedQuestion {
  return {
    accepted: [], body: "", correctOptions: [], difficulty: "easy", figures: [], images: [], marks: "1", notes: [], options: [],
    parentPosition: null, sectionName: "Maths", solution: "", solutionFigures: [], solutionImages: [], tolerance: "", topic: "Topic", type: "mcq",
    ...patch,
  } as StagedQuestion;
}

const di = { parentPosition: 2, sectionName: "Data Interpretation" };
const good = (): StagedQuestion[] => [
  question({ body: "A gardener plants 12 rows of 15 tulips each. How many tulips are planted in total?", correctOptions: [1], options: ["170", "180", "190", "200"], solution: "Multiply the rows by the tulips in each row to get 12 times 15." }),
  question({ body: "A tank holds 240 litres and drains at 8 litres every minute. How long until it is empty?", correctOptions: [2], difficulty: "medium", options: ["20 minutes", "25 minutes", "30 minutes", "35 minutes"], solution: "Divide the volume by the rate, which gives 240 over 8. Minute Left Gone Rate Start End Total Check" }),
  question({ body: "The bar graph shows visitors to a small museum over three months.", figures: [1], sectionName: "Data Interpretation", type: "di_stimulus" }),
  question({ ...di, body: "In which month did the museum receive the most visitors of all?", correctOptions: [1], options: ["June", "July", "August", "None"], solutionFigures: [2] }),
  question({ ...di, body: "By how many did the visitors in July exceed the visitors in June?", correctOptions: [1], difficulty: "hard", options: ["10", "20", "30", "40"], solution: "Subtract the June bar from the July bar to find the difference." }),
];
const asItems = (questions: StagedQuestion[]): CheckItem[] => questions.map((parsed, position) => ({ parsed, position }));
const reasons = (questions: StagedQuestion[]) =>
  [...checkPaper(paper, asItems(questions))].flatMap(([position, found]) => found.filter(({ level }) => level === "needs").map(({ text }) => `${position}: ${text}`));
const changed = (position: number, patch: Partial<StagedQuestion>) => good().map((entry, at) => (at === position ? { ...entry, ...patch } : entry));

describe("checkPaper", () => {
  it("raises nothing on a faithful import", () => {
    expect(reasons(good())).toEqual([]);
  });

  it("names both places when a chart is on the wrong question", () => {
    const moved = changed(2, { figures: [] });
    moved[1] = { ...moved[1], figures: [1] };
    expect(reasons(moved)).toEqual([
      "1: Figure 1 is on this question, but the paper has it somewhere else.",
      "2: Figure 1 is with this question in the paper, but was put somewhere else.",
    ]);
  });

  it("reports a table the solution lost", () => {
    expect(reasons(changed(1, { solution: "Divide the volume by the rate, which gives 240 over 8." }))).toEqual([expect.stringContaining("minute left gone rate")]);
  });

  it("only notes a solution written in other words", () => {
    const found = checkPaper(paper, asItems(changed(1, { solution: "The answer comes from a simple division of capacity by speed of draining." }))).get(1);
    expect(found?.map(({ level }) => level)).toEqual(["note"]);
  });

  it("reports a wrong answer, option, number and difficulty", () => {
    expect(reasons(changed(0, { correctOptions: [2] }))).toEqual(["0: The paper's answer is B, the import says C."]);
    expect(reasons(changed(0, { options: ["170", "185", "190", "200"] }))).toEqual(["0: Option B differs from the paper."]);
    expect(reasons(changed(0, { body: "A gardener plants 12 rows of 16 tulips each. How many tulips are planted in total?" }))).toEqual(["0: The question says 16, which the paper does not."]);
    expect(reasons(changed(0, { difficulty: "hard" }))).toEqual(["0: The paper says easy, the import says hard."]);
  });

  it("reports a question that is not in the paper", () => {
    expect(reasons([...good(), question({ body: "Which planet in our solar system has the largest number of moons today?", sectionName: "Data Interpretation" })])).toEqual([
      "5: This question was not found in the paper. Compare it with the original.",
    ]);
  });
});

describe("missedQuestions", () => {
  it("finds a question the import left out, and nothing otherwise", () => {
    expect(missedQuestions(paper, asItems(good()))).toEqual([]);
    expect(missedQuestions(paper, asItems(good()).filter(({ position }) => position !== 1))).toEqual([expect.stringContaining("A tank holds")]);
  });
});

describe("locatePaper", () => {
  it("finds a solution that is only a picture by its number", () => {
    const lines = paperLines(paper);
    const spot = locatePaper(lines, locateItems(asItems(good()))).spots.get(3)!;
    expect(spot.solutionByWording).toBe(false);
    expect(spot.solution.map(({ from, to }) => lines.slice(from, to))).toEqual([["Q1.", "[[figure:2]]", "Answer: (B) July"]]);
  });

  it("shows a chart printed above a set's introduction with it", () => {
    expect(withPictureAbove(["(d) 4", "[[figure:1]]", "The chart shows"], { from: 2, to: 3 })).toEqual({ from: 1, to: 3 });
    expect(withPictureAbove(["[[figure:1]]", "The chart shows", "[[figure:2]]"], { from: 1, to: 3 })).toEqual({ from: 1, to: 3 });
  });
});

describe("the check as a flag", () => {
  const data = (patch: Partial<PaperItem> = {}): PaperData => ({
    items: changed(0, { difficulty: "hard" }).map((parsed, position) => ({ id: position, label: "", parsed, position, questionId: null, status: "pending_review", ...(position === 0 ? patch : {}) })),
    newSections: [], sections: [{ id: 1, name: "Maths" }, { id: 2, name: "Data Interpretation" }], sourceText: paper,
  }) as unknown as PaperData;

  it("needs the admin until this warning itself is accepted", () => {
    expect(paperFlag(data().items[0], data(), 1)?.kind).toBe("check");
    expect(paperFlag(data().items[0], { ...data({ seen: true, pictureChecked: true }) }, 1)?.kind).toBe("check");
    const accepted = data({ checked: true });
    expect(paperFlag(accepted.items[0], accepted, 1)).toBeNull();
  });

  it("still finds every question after one is moved to another section", () => {
    const start = data();
    const labels = labelPaperItems(start.items);
    const labelled = { ...start, items: start.items.map((item, index) => ({ ...item, label: labels[index] })), settings: {} } as PaperData;
    const before = paperCheckSummary(labelled);
    expect(before).toEqual({ differ: 1, matched: 4, missed: [], total: 5 });
    expect(paperCheckSummary(moveToSection(labelled, 0, "Data Interpretation"))).toEqual(before);
  });

  it("counts what matches, and says nothing without a paper", () => {
    expect(paperCheckSummary(data())).toEqual({ differ: 1, matched: 4, missed: [], total: 5 });
    expect(paperCheckSummary({ ...data(), sourceText: undefined })).toBeNull();
  });
});
