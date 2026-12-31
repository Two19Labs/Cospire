// The standard prompt an admin copies into whichever model they use, with a
// question document attached.
//
// Built from the parser's own limits rather than typed out, for the reason the
// ARS prompt gives: a prompt that drifts from the parser tells the model to
// produce something this platform then refuses. Written to the model, not the
// admin.

import { maxQuestionsPerImport } from "./import-spec";
import { maxOptions } from "./question-input";

const example = `{
  "document": "Aptitude practice set 4",
  "sections": [
    { "name": "Quantitative Aptitude", "minutes": 40 },
    { "name": "Logical Reasoning", "minutes": 40 }
  ],
  "questions": [
    {
      "type": "mcq",
      "section": "Quantitative Aptitude",
      "topic": "Profit and loss",
      "difficulty": "medium",
      "marks": 3,
      "question": "A shopkeeper marks an item 25% above cost and gives a 10% discount.\\nWhat is the profit percentage?",
      "options": ["12.5%", "15%", "10%", "12%"],
      "answer": "A",
      "solution": "1.25 × 0.9 = 1.125, so the profit is 12.5%."
    },
    {
      "type": "tita",
      "section": "Quantitative Aptitude",
      "topic": "Quadratic equations",
      "difficulty": "easy",
      "marks": 3,
      "question": "If x² − 5x + 6 = 0 and x > 2, find x.",
      "answer": "3"
    },
    {
      "type": "di_set",
      "section": "Logical Reasoning",
      "topic": "Tables",
      "difficulty": "medium",
      "passage": "The table below shows quarterly sales (₹ lakh) of four stores A–D.\\n[[figure:3]]",
      "questions": [
        {
          "type": "tita",
          "marks": 3,
          "question": "What were store B's total sales across the year, in ₹ lakh?",
          "answer": "148"
        },
        {
          "type": "mcq",
          "marks": 3,
          "question": "Which store grew fastest from Q1 to Q4?",
          "options": ["A", "B", "C", "D"],
          "answer": "C"
        }
      ]
    }
  ]
}`;

// The bank's own names, so the model picks from them. Kept short: the most used
// topics of each section.
const topicsPerSection = 30;

function bankNames(bank: BankNames[]): string {
  if (bank.length === 0) return "";
  const lines = bank.map(({ section, topics }) => `- ${section}${topics.length > 0 ? `: ${topics.slice(0, topicsPerSection).join("; ")}` : ""}`);
  return `The question bank already has these sections and their topics. Use these names, spelled
exactly so, for "section" and "topic" wherever one fits; write a new one only when none does.
${lines.join("\n")}

`;
}

export interface BankNames {
  section: string;
  // Most used first.
  topics: string[];
}

export function buildQuestionImportPrompt(bank: BankNames[] = []): string {
  return `You are converting a document of aptitude-test questions into JSON for a question bank.
Return ONLY a JSON object. No commentary before or after it.
It must be valid JSON: inside any text, write a double quote as \\" or use single quotes ('Standard', not "Standard").

Rules:

1. "questions" lists every question in the document, in order, at most ${maxQuestionsPerImport} in total
   (a set's sub-questions count too). Do NOT skip, merge, rewrite or invent questions.
2. "type" is one of:
   - "mcq"       one correct option
   - "mcq_multi" more than one correct option
   - "tita"      a typed numerical answer, no options
   - "essay"     an essay or written-ability prompt the student writes prose for,
                 no options and no answer key
   - "di_set"    a shared passage, table or chart followed by its own questions
                 (data interpretation, caselets, reading comprehension)
3. Every question needs "question" (its text), "topic", "difficulty" ("easy", "medium" or
   "hard") and "section". Use the section names the document uses, written in full.
   If the document does not state a difficulty, judge it; if it does not state a topic,
   name the narrowest topic the question tests.
4. Give "marks" only if the document states them. Do not guess marks.
5. For "mcq" and "mcq_multi", give "options" as a list of the option texts only, without
   the letters, at most ${maxOptions}. Give "answer" as the letter: "B", or for
   mcq_multi a list: ["A", "C"].
6. For "tita", give "answer" as the number, exactly as the key states it. If several
   forms are acceptable, give a list: ["0.5", "1/2"].
   For "essay", give NO "options" and NO "answer": an essay is marked by a person, so
   there is no key to find. Give the prompt as "question", and include "marks" only if
   the document states them. A choice such as "answer any one of the following two" is
   two separate "essay" questions, both included.
7. For "di_set", give the shared text as "passage", plus "section", "topic" and
   "difficulty", and put its questions in "questions". Sub-questions need "type",
   "question", "answer" and, if stated, "marks". Leave a numbering line such as
   "Directions for questions 6 to 8:" out of "passage": start it at the shared text
   itself.
8. Answer keys are often at the end of a document. Match each answer to its question by
   number and put it on that question. If a question has no answer anywhere in the
   document, leave "answer" out rather than working one out.
9. Include "solution" when the document gives a worked solution or explanation.
10. Write maths as plain text with Unicode: x², √, π, ≤, ≥, ½, ×, ÷. Keep line breaks as \\n.
11. Figures. The text may already carry markers such as [[figure:1]], [[figure:2]],
    numbered in the order the pictures appear in the document. If it does:
    - keep each marker exactly as written, in the question it belongs to, including
      inside a "passage" or a "solution";
    - a marker inside a worked solution goes in that question's "solution": never
      drop it, even where the solution is otherwise shortened;
    - never renumber one, never invent one, and never write a marker for a picture
      the text does not already mark;
    - a marker belonging to a whole DI set goes in that set's "passage".
    If the text carries no markers and you are reading the document itself, write
    [[figure]] at each point where it shows a chart, graph, table image, diagram or
    picture the question needs. Either way, do not describe the figure's numbers
    unless they are also written out in the text.
12. Do not copy the document's text out a second time: no "source" field.
13. Do NOT invent ids, keys or numbering fields.
14. "sections" lists the document's sections in the order they appear, each with
    "name" (exactly as used in "section" above) and "minutes" (its time limit) if the
    document states one. Leave "minutes" out where no time limit is stated, and leave
    "sections" out entirely if the document has no sections.

Example of the exact shape:

${example}

${bankNames(bank)}The document follows.`;
}
