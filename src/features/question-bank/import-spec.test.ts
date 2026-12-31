import { describe, expect, it } from "vitest";

import { buildQuestionImportPrompt } from "./import-prompt";
import { parseImportedQuestions } from "./import-spec";

function paste(questions: unknown[], extra: Record<string, unknown> = {}): string {
  return JSON.stringify({ questions, ...extra });
}

const base = { difficulty: "medium", marks: 3, section: "QA", topic: "Percentages" };

describe("parseImportedQuestions", () => {
  it("reads the prompt's own example without a single problem", () => {
    const prompt = buildQuestionImportPrompt();
    const example = prompt.slice(prompt.indexOf("{"), prompt.lastIndexOf("}") + 1);
    const { items, problems, documentName } = parseImportedQuestions(example);

    expect(problems).toEqual([]);
    expect(documentName).toBe("Aptitude practice set 4");
    expect(items.map((item) => item.parsed?.type)).toEqual(["mcq", "numerical", "di_stimulus", "numerical", "mcq"]);
    expect(items.every((item) => item.problems.length === 0)).toBe(true);
    expect(items[0].parsed?.correctOptions).toEqual([0]);
    expect(items[3].parsed).toMatchObject({ parentPosition: 2, sectionName: "Logical Reasoning", topic: "Tables" });
    // The example's DI passage carries [[figure:3]]. The prompt and the parser
    // are checked against each other here on purpose: a marker shape changed in
    // one and not the other would leave every imported figure unattached, and
    // nothing else would notice.
    expect(items[2].parsed?.figures).toEqual([3]);
    expect(items[2].parsed?.notes).toEqual([]);
    expect(items[2].parsed?.body).not.toMatch(/\[\[/);
  });

  describe("figure markers", () => {
    it("records a numbered marker against the question and takes it out of the text", () => {
      const { items } = parseImportedQuestions(
        paste([{ ...base, answer: "1", question: "Study [[figure:2]] and answer.", type: "tita" }]),
      );
      expect(items[0].parsed?.figures).toEqual([2]);
      expect(items[0].parsed?.body).toBe("Study and answer.");
      // A number is resolved to an image at staging, so there is nothing for the
      // admin to do and nothing to tell them.
      expect(items[0].parsed?.notes).toEqual([]);
    });

    it("keeps an unnumbered marker as the note it has always been", () => {
      const { items } = parseImportedQuestions(
        paste([{ ...base, answer: "1", question: "Study [[figure]] and answer.", type: "tita" }]),
      );
      expect(items[0].parsed?.figures).toEqual([]);
      expect(items[0].parsed?.notes.join(" ")).toMatch(/Paste or upload it before approving/);
    });

    it("takes a numbered marker out of the solution too", () => {
      const { items } = parseImportedQuestions(
        paste([{ ...base, answer: "1", question: "Q", solution: "See figure [[figure:5]]", type: "tita" }]),
      );
      expect(items[0].parsed?.solutionFigures).toEqual([5]);
      expect(items[0].parsed?.solution).toBe("See figure");
      expect(items[0].parsed?.solution).not.toMatch(/\[\[/);
    });

    it("notes an unnumbered marker in a solution", () => {
      const { items } = parseImportedQuestions(
        paste([{ ...base, answer: "1", question: "Q", solution: "See [[figure]]", type: "tita" }]),
      );
      expect(items[0].parsed?.solutionFigures).toEqual([]);
      expect(items[0].parsed?.notes.join(" ")).toMatch(/solution has a figure.*Paste or upload it/);
    });

    it("reads every spelling of a marker the prompt or a model might produce", () => {
      const { items } = parseImportedQuestions(
        paste([
          { ...base, answer: "1", question: "[[figure:1]] [[Figure: 2]] [[image 3]] [[fig:4]] [[chart:5]]", type: "tita" },
        ]),
      );
      expect(items[0].parsed?.figures).toEqual([1, 2, 3, 4, 5]);
      expect(items[0].parsed?.body).toBe("");
    });

    it("counts one figure once however often a question names it", () => {
      const { items } = parseImportedQuestions(
        paste([{ ...base, answer: "1", question: "[[figure:2]] and again [[figure:2]]", type: "tita" }]),
      );
      expect(items[0].parsed?.figures).toEqual([2]);
    });

    it("keeps a figure that sits inside an option, and still flags the option", () => {
      const { items } = parseImportedQuestions(
        paste([{ ...base, answer: "A", options: ["[[figure:4]]", "none of these"], question: "Which shape?" }]),
      );
      expect(items[0].parsed?.figures).toEqual([4]);
      expect(items[0].parsed?.options).toEqual(["", "none of these"]);
      expect(items[0].parsed?.notes.join(" ")).toMatch(/An option contains figure 4.*retype the option/);
    });

    it("reads a question that is nothing but a figure", () => {
      const { items } = parseImportedQuestions(
        paste([{ ...base, answer: "7", question: "[[figure:1]]", type: "tita" }]),
      );
      expect(items[0].parsed?.body).toBe("");
      expect(items[0].parsed?.figures).toEqual([1]);
      expect(items[0].problems).toEqual([]);
    });

    it("carries a set's figure on the set, not on its sub-questions", () => {
      const { items } = parseImportedQuestions(
        paste([
          {
            ...base,
            passage: "The table below. [[figure:9]]",
            questions: [{ answer: "4", marks: 3, question: "Total?", type: "tita" }],
            type: "di_set",
          },
        ]),
      );
      expect(items[0].parsed?.figures).toEqual([9]);
      expect(items[1].parsed?.figures).toEqual([]);
      expect(items[1].parsed?.parentPosition).toBe(0);
    });
  });

  it("takes the JSON out of prose and code fences", () => {
    const wrapped = `Here are the questions:\n\`\`\`json\n${paste([{ ...base, answer: "b", options: ["1", "2"], question: "Q" }])}\n\`\`\`\nLet me know!`;
    expect(parseImportedQuestions(wrapped).items).toHaveLength(1);
  });

  it("accepts a bare list", () => {
    expect(parseImportedQuestions(JSON.stringify([{ ...base, answer: "5", question: "Q" }])).items).toHaveLength(1);
  });

  it.each([
    ["B", 1],
    ["b", 1],
    ["(c)", 2],
    ["Option D", 3],
    ["15%", 1],
    ["2", 1],
  ])("reads the answer %j as option %i", (answer, index) => {
    const { items } = parseImportedQuestions(
      paste([{ ...base, answer, options: ["12.5%", "15%", "10%", "12%"], question: "Q", type: "mcq" }]),
    );
    expect(items[0].parsed?.correctOptions).toEqual([index]);
    expect(items[0].problems).toEqual([]);
  });

  it("prefers an option's own text over its position", () => {
    const { items } = parseImportedQuestions(
      paste([{ ...base, answer: "3", options: ["2", "3", "4"], question: "Q", type: "mcq" }]),
    );
    expect(items[0].parsed?.correctOptions).toEqual([1]);
  });

  it.each([["A, C"], ["A and C"], ["AC"], [["A", "C"]]])("reads %j as two answers", (answer) => {
    const { items } = parseImportedQuestions(
      paste([{ ...base, answer, options: ["21", "23", "29"], question: "Q", type: "mcq_multi" }]),
    );
    expect(items[0].parsed?.correctOptions).toEqual([0, 2]);
  });

  it("promotes an MCQ with two answers to multiple correct, and says so", () => {
    const { items } = parseImportedQuestions(
      paste([{ ...base, answer: ["A", "B"], options: ["x", "y", "z"], question: "Q", type: "mcq" }]),
    );
    expect(items[0].parsed?.type).toBe("mcq_multi");
    expect(items[0].parsed?.notes.join(" ")).toMatch(/multiple correct/);
  });

  it("stages a question whose answer matches no option, with the problem", () => {
    const { items } = parseImportedQuestions(
      paste([{ ...base, answer: "E", options: ["a", "b"], question: "Q", type: "mcq" }]),
    );
    expect(items[0].parsed).not.toBeNull();
    expect(items[0].problems.join(" ")).toMatch(/does not match any option/);
  });

  it("stages a question with no answer and asks for one, rather than guessing", () => {
    const { items } = parseImportedQuestions(paste([{ ...base, options: ["a", "b"], question: "Q", type: "mcq" }]));
    expect(items[0].problems.join(" ")).toMatch(/no answer was given/);
  });

  it("reads typed answers from a number, a string, a list and an 'or'", () => {
    const read = (answer: unknown) =>
      parseImportedQuestions(paste([{ ...base, answer, question: "Q", type: "tita" }])).items[0].parsed?.accepted;
    expect(read(12)).toEqual(["12"]);
    expect(read("0.5")).toEqual(["0.5"]);
    expect(read(["0.5", "1/2"])).toEqual(["0.5", "1/2"]);
    expect(read("0.5 or 1/2")).toEqual(["0.5", "1/2"]);
  });

  it("flags a typed answer the checker cannot compare", () => {
    const { items } = parseImportedQuestions(paste([{ ...base, answer: "about 12", question: "Q", type: "tita" }]));
    expect(items[0].problems.join(" ")).toMatch(/not a number/);
  });

  it("infers the type from the shape when none is given", () => {
    const { items } = parseImportedQuestions(
      paste([
        { ...base, answer: "A", options: ["x", "y"], question: "With options" },
        { ...base, answer: "7", question: "Without" },
      ]),
    );
    expect(items.map((item) => item.parsed?.type)).toEqual(["mcq", "numerical"]);
  });

  it("maps difficulty synonyms and flags a missing one", () => {
    const read = (difficulty?: string) =>
      parseImportedQuestions(paste([{ ...base, answer: "1", difficulty, question: "Q", type: "tita" }])).items[0];
    expect(read("Moderate").parsed?.difficulty).toBe("medium");
    expect(read("tough").parsed?.difficulty).toBe("hard");
    expect(read(undefined).problems.join(" ")).toMatch(/no difficulty/);
  });

  it("does not guess marks", () => {
    const { items } = parseImportedQuestions(paste([{ ...base, answer: "1", marks: undefined, question: "Q", type: "tita" }]));
    expect(items[0].parsed?.marks).toBe("");
  });

  it("refuses an unknown type but still stages the entry for the record", () => {
    const { items } = parseImportedQuestions(paste([{ ...base, answer: "x", question: "Draw a graph", type: "sketch" }]));
    expect(items[0].parsed).toBeNull();
    expect(items[0].problems.join(" ")).toMatch(/"sketch" is not a question type/);
  });

  it("reads an essay, and drops the options or key a model invents for one", () => {
    const { items } = parseImportedQuestions(
      paste([{ ...base, answer: "B", marks: 20, options: ["One", "Two"], question: "Write on failure.", type: "WAT" }]),
    );
    // The options stay on the staged record and the note says they were left
    // out, exactly as a typed-answer question's are: approval drops them,
    // because `validateQuestion` keeps options for choice questions only.
    expect(items[0].parsed).toMatchObject({ body: "Write on failure.", correctOptions: [], marks: "20", type: "essay" });
    expect(items[0].parsed?.accepted).toEqual([]);
    expect(items[0].problems).toEqual([]);
    expect(items[0].parsed?.notes.join(" ")).toMatch(/an essay has no options/);
    expect(items[0].parsed?.notes.join(" ")).toMatch(/marked by a person/);
  });

  it("gives a set's sub-questions the set's section, topic and difficulty unless they state their own", () => {
    const { items } = parseImportedQuestions(
      paste([
        {
          difficulty: "hard",
          passage: "Table",
          questions: [
            { answer: "1", question: "One", type: "tita" },
            { answer: "2", difficulty: "easy", question: "Two", topic: "Averages", type: "tita" },
          ],
          section: "DILR",
          topic: "Tables",
          type: "di_set",
        },
      ]),
    );
    expect(items[0].parsed).toMatchObject({ marks: "0", type: "di_stimulus" });
    expect(items[0].raw.questions).toBeUndefined();
    expect(items[1].parsed).toMatchObject({ difficulty: "hard", parentPosition: 0, sectionName: "DILR", topic: "Tables" });
    expect(items[2].parsed).toMatchObject({ difficulty: "easy", topic: "Averages" });
  });

  it("refuses a set inside a set", () => {
    const { items } = parseImportedQuestions(
      paste([{ ...base, passage: "P", questions: [{ passage: "Q", question: "x", type: "di_set" }], type: "di_set" }]),
    );
    expect(items[1].problems.join(" ")).toMatch(/cannot sit inside another set/);
  });

  it("refuses a paste with no JSON, a cut-off one, and one with no questions", () => {
    expect(parseImportedQuestions("Sorry, I cannot read that file.").problems[0]).toMatch(/no JSON/);
    expect(parseImportedQuestions('{"questions": [{"question": "Q"').problems[0]).toMatch(/cut off/);
    expect(parseImportedQuestions('{"questions": []}').problems[0]).toMatch(/No questions/);
  });

  it("says where a broken answer stops, counting sub-questions and ignoring sections", () => {
    const answer = '{"sections": [{"name": "QA", "minutes": 40}], "questions": [{"question": "A", "answer": "1"}, {"type": "di_set", "passage": "P", "questions": [{"question": "B", "answer": "2"}, {"question": "C", "answer": "3"}]}, {"question": "D", "answer": "4"}, {"question": "E", "ans';
    expect(parseImportedQuestions(answer).problems[0]).toMatch(/stops after question 4, so it was cut off/);
    expect(parseImportedQuestions('{"questions": [{"question": "A"').problems[0]).toMatch(/stops before the first question is complete/);
    expect(parseImportedQuestions('{"questions": [{"question": "A", "answer": "1"}, {"question": "B" "answer": "2"}]}').problems[0]).toMatch(/goes wrong after question 1\b/);
  });

  it("refuses more questions than one import takes, counting sub-questions", () => {
    const many = Array.from({ length: 201 }, (_, index) => ({ ...base, answer: "1", question: `Q${index}` }));
    expect(parseImportedQuestions(paste(many)).problems[0]).toMatch(/at most 200/);
  });
});

describe("section names", () => {
  const aliases: [string, string][] = [
    ["Quants", "Quantitative Aptitude"],
    ["quant", "Quantitative Aptitude"],
    ["QA", "Quantitative Aptitude"],
    ["quantitative aptitude", "Quantitative Aptitude"],
    ["Quantitative Ability", "Quantitative Aptitude"],
    ["Section 2: DATA INTERPRETATION (10 questions)", "Data Interpretation"],
    ["data-interpretation", "Data Interpretation"],
    ["Quants Section", "Quantitative Aptitude"],
    ["mathematics", "Maths"],
    ["GENERAL KNOWLEDGE", "General Knowledge"],
    ["SCIENCE and nature", "Science and Nature"],
    ["reading of maps", "Reading of Maps"],
    ["GK", "GK"],
    ["LR", "Logical Reasoning"],
    ["logical reasoning", "Logical Reasoning"],
    ["DI", "Data Interpretation"],
    ["data interpretation", "Data Interpretation"],
    ["VARC", "Verbal Ability and Reading Comprehension"],
    ["verbal", "Verbal Ability and Reading Comprehension"],
    ["verbal ability", "Verbal Ability and Reading Comprehension"],
    ["Verbal Ability and Reading Comprehension", "Verbal Ability and Reading Comprehension"],
  ];

  it.each(aliases)("maps %j to %j", (section, expected) => {
    const { items } = parseImportedQuestions(
      paste([{ answer: "1", difficulty: "easy", question: "Q", section, topic: "T", type: "tita" }]),
    );
    expect(items[0].parsed?.sectionName).toBe(expected);
  });

  it.each(["LRDI", "DILR", "Data Interpretation and Logical Reasoning"])("leaves ambiguous %j unchanged", (section) => {
    const { items } = parseImportedQuestions(
      paste([{ answer: "1", difficulty: "easy", question: "Q", section, topic: "T", type: "tita" }]),
    );
    expect(items[0].parsed?.sectionName).toBe(section);
  });

  it("tidies the spelling of a section it does not know", () => {
    const { items } = parseImportedQuestions(
      paste([
        { answer: "1", difficulty: "easy", question: "Q", section: "  General   Awareness  ", topic: "T", type: "tita" },
      ]),
    );
    expect(items[0].parsed?.sectionName).toBe("General Awareness");
  });

  it("still matches section minutes under the normalised names", () => {
    const outcome = parseImportedQuestions(
      JSON.stringify({
        questions: [{ answer: "1", difficulty: "easy", question: "Q", section: "Quants", topic: "T", type: "tita" }],
        sections: [{ minutes: 25, name: "QA" }],
      }),
    );
    expect(outcome.items[0].parsed?.sectionMinutes).toBe(25);
  });
});

describe("question labels", () => {
  const valid = { answer: "1", difficulty: "easy", type: "tita" };

  it("names a warning by its section and the paper's own numbering", () => {
    const questions = [
      ...Array.from({ length: 15 }, (_, index) => ({
        ...valid,
        question: `Q${index + 1}`,
        section: "Quants",
      })),
      { ...valid, question: "Q16", section: "Logical Reasoning" },
    ];
    const { items } = parseImportedQuestions(paste(questions));
    expect(items[15].problems[0]).toBe(
      "Logical Reasoning, Q1 (16th overall): no topic was given. Every question needs one.",
    );
  });

  it("keeps Question N with no section given", () => {
    const { items } = parseImportedQuestions(paste([{ ...valid, question: "Q" }]));
    expect(items[0].problems[0]).toBe("Question 1: no topic was given. Every question needs one.");
  });

  it("numbers DI sub-questions like any question, as the paper does", () => {
    const questions = [
      { ...valid, question: "Q1", section: "Quants" },
      {
        passage: "Table",
        questions: [{ difficulty: "easy", question: "Part question", topic: "T", type: "tita" }],
        section: "LR",
        topic: "T",
        type: "di_set",
      },
      { ...valid, question: "Q3", section: "LR" },
    ];
    const { items } = parseImportedQuestions(paste(questions));
    expect(items[2].problems[0]).toBe(
      "Logical Reasoning, Q1 (2nd overall): no answer was given. Enter the correct answer.",
    );
    expect(items[3].problems[0]).toBe(
      "Logical Reasoning, Q2 (3rd overall): no topic was given. Every question needs one.",
    );
  });

  it.each([
    [0, "Q1 (1st overall)"],
    [1, "Q2 (2nd overall)"],
    [2, "Q3 (3rd overall)"],
    [10, "Q11 (11th overall)"],
    [11, "Q12 (12th overall)"],
    [12, "Q13 (13th overall)"],
    [20, "Q21 (21st overall)"],
    [21, "Q22 (22nd overall)"],
    [22, "Q23 (23rd overall)"],
  ])("uses a correct ordinal for question %i", (index, label) => {
    const questions = Array.from({ length: 23 }, (_, n) => ({
      ...valid,
      question: `Q${n + 1}`,
      section: "Logical Reasoning",
    }));
    const { items } = parseImportedQuestions(paste(questions));
    expect(items[index].problems[0]).toContain(label);
  });
});

describe("section minutes", () => {
  const question = (section: string) => ({ answer: "A", difficulty: "easy", options: ["1", "2"], question: "Pick one", section, topic: "Ratios", type: "mcq" });

  it("stamps each question with its section's stated minutes, matching names loosely", () => {
    const outcome = parseImportedQuestions(
      JSON.stringify({
        questions: [question("VARC"), question("QA"), question("DILR")],
        sections: [{ minutes: 40, name: " varc " }, { minutes: 40, name: "QA" }, { name: "DILR" }],
      }),
    );
    expect(outcome.items.map((item) => item.parsed?.sectionMinutes)).toEqual([40, 40, null]);
  });

  it("ignores minutes that are not whole and within a mock's limit", () => {
    const outcome = parseImportedQuestions(
      JSON.stringify({ questions: [question("QA"), question("VARC")], sections: [{ minutes: 0, name: "QA" }, { minutes: 12.5, name: "VARC" }] }),
    );
    expect(outcome.items.map((item) => item.parsed?.sectionMinutes)).toEqual([null, null]);
  });
});

describe("answers a chat model really writes", () => {
  const base = { section: "QA", topic: "Algebra", difficulty: "easy" };
  const one = (q: Record<string, unknown>) => parseImportedQuestions(JSON.stringify({ questions: [{ ...base, ...q }] })).items[0];

  it("repairs unescaped quotes, raw line breaks, LaTeX backslashes and trailing commas", () => {
    const broken = `{"questions": [{"section": "QA", "topic": "Algebra", "difficulty": "easy",
      "question": "Which is the "best" value of \\sqrt{x}?
Pick one.", "options": ["1", "2",], "answer": "B",}]}`;
    const outcome = parseImportedQuestions(broken);
    expect(outcome.problems).toEqual([]);
    expect(outcome.items[0].parsed?.body).toBe('Which is the "best" value of \\sqrt{x}?\nPick one.');
    expect(outcome.items[0].parsed?.correctOptions).toEqual([1]);
  });

  it("repairs curly quotes used as the JSON's quote marks", () => {
    const outcome = parseImportedQuestions(`{“questions”: [{“section”: “QA”, “topic”: “Algebra”, “difficulty”: “easy”, “question”: “2+2?”, “answer”: “4”}]}`);
    expect(outcome.problems).toEqual([]);
    expect(outcome.items[0].parsed?.accepted).toEqual(["4"]);
  });

  it("still reports an answer that is cut off", () => {
    expect(parseImportedQuestions('{"questions": [{"question": "2+2').problems[0]).toMatch(/cut off/);
  });

  it("reads options written as a letter map and lettered options", () => {
    expect(one({ question: "?", options: { A: "10", B: "20" }, answer: "B" }).parsed?.correctOptions).toEqual([1]);
    const lettered = one({ question: "?", options: ["(a) 10", "(b) 20", "(c) 30"], answer: "30" }).parsed;
    expect(lettered?.options).toEqual(["10", "20", "30"]);
    expect(lettered?.correctOptions).toEqual([2]);
    expect(one({ question: "?", options: ["A. Mr. X", "Mr. Y"], answer: "Mr. Y" }).parsed?.options).toEqual(["A. Mr. X", "Mr. Y"]);
  });

  it("reads an answer that echoes the option after its letter", () => {
    expect(one({ question: "?", options: ["10", "24"], answer: "(B) 24" }).parsed?.correctOptions).toEqual([1]);
    expect(one({ question: "?", options: ["10", "24"], answer: "Option B: 24" }).parsed?.correctOptions).toEqual([1]);
    expect(one({ type: "mcq_multi", question: "?", options: ["1", "2", "3"], answer: "A C" }).parsed?.correctOptions).toEqual([0, 2]);
  });

  it("tidies typed answers with grouping, currency or units, and says so", () => {
    const tidy = one({ question: "?", answer: "₹ 1,20,000" }).parsed;
    expect(tidy?.accepted).toEqual(["120000"]);
    expect(tidy?.notes.join(" ")).toMatch(/was read as/);
    expect(one({ question: "?", answer: "24 cm" }).parsed?.accepted).toEqual(["24"]);
    expect(one({ question: "?", answer: "35%" }).parsed?.accepted).toEqual(["35"]);
    expect(one({ question: "?", answer: "about ten" }).problems.join(" ")).toMatch(/not a number/);
  });

  it("flattens questions grouped under their sections", () => {
    const outcome = parseImportedQuestions(
      JSON.stringify({ sections: [{ name: "LR", minutes: 40, questions: [{ topic: "Puzzles", difficulty: "hard", question: "?", answer: "3" }] }] }),
    );
    expect(outcome.items[0].parsed?.sectionName).toBe("Logical Reasoning");
    expect(outcome.items[0].parsed?.sectionMinutes).toBe(40);
  });

  it("recognises a set whose sub-questions are under another name", () => {
    const outcome = parseImportedQuestions(
      JSON.stringify({ questions: [{ ...base, passage: "Table [[figure:1]]", subQuestions: [{ question: "?", answer: "2" }] }] }),
    );
    expect(outcome.items.map((item) => item.parsed?.type)).toEqual(["di_stimulus", "numerical"]);
  });
});
