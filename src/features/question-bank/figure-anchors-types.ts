// The contract between the pieces that place a paper's pictures from the PDF's
// own layout rather than from labels a chat model has to copy. Owner decision
// 2026-12-19: pictures are placed by where they sit on the page, against the
// paper's own question and solution numbers.
//
//   line-kind.ts       classifyLine     what one line of the paper is
//   figure-anchors.ts  anchorFigures    which numbered block each picture sits in
//   anchor-match.ts    attachByAnchor   that block's question in the parsed answer

// One line of a paper's text, as far as numbering goes.
export type LineKind =
  // A section heading: "QUANTS", "LOGICAL REASONING", "Data Interpretation".
  // `section` is the canonical name when it is a known one (normaliseSectionName
  // in import-spec.ts), otherwise the heading's own text, trimmed.
  | { kind: "heading"; section: string }
  // A question or solution number at the start of a line: "Q1.", "Q.2", "Q 8.",
  // "1.", "1)", "Sol 14.", "Solution 3:", "Ans 4.". `solution` is true when the
  // line itself says it is a solution or answer ("Sol", "Solution", "Ans").
  // `bare` is true for a number alone ("1.", "2)"): it can continue a run but
  // never restart one, since worked solutions number their own steps that way.
  | { kind: "label"; number: number; solution: boolean; bare?: boolean }
  // The opening of a shared set: "Directions for questions 11 to 14:",
  // "Questions 6-8 are based on ...", "Read the passage and answer Q 21-24".
  | { kind: "directions"; first: number; last: number }
  // A line that opens the solutions or answer-key part of the paper:
  // "Solutions", "Answer Key", "Explanations", "Detailed Solutions".
  | { kind: "solutions"; section?: string }
  | { kind: "text" };

// Where one picture sits, by the paper's own numbering.
export interface FigureAnchor {
  // The figure number, as in [[figure:N]].
  n: number;
  // The heading the picture is under, as `classifyLine` reports it; null when
  // the paper has no section headings before it.
  section: string | null;
  // The question or solution number of the block it sits in; null when it sits
  // before any number (a cover picture).
  number: number | null;
  // Whether that block is a question or its solution.
  part: "question" | "solution";
  // True when the picture belongs to a shared set's passage: it sits between a
  // "directions" line and that set's first question. `number` is then the set's
  // first question number.
  set: boolean;
}
