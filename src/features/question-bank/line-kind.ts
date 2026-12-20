import type { LineKind } from "./figure-anchors-types";
import { normaliseSectionName } from "./import-spec";

const sectionWord = "qa|quants?|lr|di|dilr|varc|logical reasoning|data interpretation|quantitative aptitude";
const solutionsLine = new RegExp(
  // "LR SOLUTIONS", "QA Solutions", "SOLUTION QA": a section name may come
  // before or after, and names the section whose solutions follow.
  `^(?:(${sectionWord})\\s+)?(?:solutions?(?:\\s+(?:and|&)\\s+explanations?)?|answers?(?:\\s+(?:and|&)\\s+solutions?)?|answer\\s+keys?(?:\\s+(?:and|&)\\s+solutions?)?|explanations?|detailed\\s+solutions?|hints?\\s+and\\s+solutions?)(?:\\s*[-–:]?\\s*(${sectionWord}))?\\s*:?\\s*$`,
  "i",
);

const directionLead = /^(?:directions?\b|questions?\b|read\s+the\s+passage\b)/i;
// The range must follow the lead closely: "Directions for questions 11 to 14",
// not "Questions on 10-15 marks ... 2010-12" further along the line.
const questionRange = /^(?:directions?|questions?|read\s+the\s+passage)\b(?:\s*(?:for|questions?|answer|and|the|passage|nos?\.?|\(|Q\.?|:)\s*)*?\s*(\d{1,3})\s*(?:to|through|and|[-–—−])\s*(?:Q\.?\s*)?(\d{1,3})\b/i;

// A number must be followed by . ) : or end the line: "Q1 120 140" (a quarterly
// table row) and "Answer 3 questions" are not labels.
const solutionPrefix = /^(?:Solution|Sol|Answer|Ans)\.?\s*(\d{1,3})\s*(?:[.):](?!\d)|$)/i;
// "Q.2 The value" (a dot before the number) needs nothing after it.
const questionPrefix = /^(?:Q\.\s*(\d{1,3})(?:[.):](?!\d)|\s|$)|(?:Q|Question)\s*(\d{1,3})\s*(?:[.):](?!\d)|$))/i;
// "1) 24 2) 36": an option row, not a question number.
const inlineMarker = /\s\d{1,2}[.)]\s/;
const bareLabel = /^(\d{1,3})[.)](?=\s|$)/;
// An answer-key label that opens a worked solution: "QUESTION 1 - A",
// "Q 3 - B", "Q4- (c)". The whole line, so "Q1 - A table shows" is not one.
const keyLabel = /^(?:Q|Question)\s*\.?\s*(\d{1,3})\s*[-–—:]\s*\(?[A-Ea-e]\)?\s*$/i;

const knownSections = new Set([
  "quants",
  "quant",
  "qa",
  "quantitative aptitude",
  "quantitative ability",
  "lr",
  "logical reasoning",
  "di",
  "data interpretation",
  "varc",
  "verbal",
  "verbal ability",
  "verbal ability and reading comprehension",
]);

// An unknown heading must be all capitals with a word of four letters or more,
// and not one of the words papers print in capitals inside a question.
const capsHeading = /^[A-Z][A-Z &]*$/;
const capsWord = /[A-Z]{4,}/;
const notHeadings = new Set(["NOTE", "FIGURE", "TABLE", "DATA", "TRUE", "FALSE", "TOTAL", "DIRECTIONS", "QUESTIONS", "INSTRUCTIONS", "OPTIONS"]);

function labelNumber(raw: string): number | null {
  const number = Number(raw);
  return number >= 1 && number <= 300 ? number : null;
}

function classifyHeading(line: string): LineKind | null {
  const collapsed = line.replace(/\s+/g, " ");
  if (knownSections.has(collapsed.toLowerCase())) {
    return { kind: "heading", section: normaliseSectionName(collapsed) };
  }
  if (line.length <= 40 && capsHeading.test(line) && capsWord.test(line) && !notHeadings.has(line)) {
    return { kind: "heading", section: line };
  }
  return null;
}

function classifyDirections(line: string): LineKind | null {
  if (!directionLead.test(line)) return null;
  const match = questionRange.exec(line);
  if (!match) return null;
  const first = Number(match[1]);
  const last = Number(match[2]);
  return first >= 1 && first <= last && last <= 300 ? { kind: "directions", first, last } : null;
}

function classifyLabel(line: string): LineKind | null {
  const keyMatch = keyLabel.exec(line);
  if (keyMatch) {
    const number = labelNumber(keyMatch[1]);
    if (number !== null) return { kind: "label", number, solution: true };
  }

  const solutionMatch = solutionPrefix.exec(line);
  if (solutionMatch) {
    const number = labelNumber(solutionMatch[1]);
    if (number !== null) return { kind: "label", number, solution: true };
  }

  const questionMatch = questionPrefix.exec(line);
  if (questionMatch) {
    const number = labelNumber(questionMatch[1] ?? questionMatch[2] ?? "");
    if (number !== null) return { kind: "label", number, solution: false };
  }

  const bareMatch = bareLabel.exec(line);
  // ponytail: a single numbered option ("2) 36") still reads as a label; the
  // anchoring step only trusts it because it sits beside a picture.
  if (bareMatch && !line.includes("=") && !inlineMarker.test(line)) {
    const number = labelNumber(bareMatch[1]);
    if (number !== null) return { kind: "label", number, solution: false };
  }

  return null;
}

export function classifyLine(text: string): LineKind {
  const line = text.trim();
  if (!line) return { kind: "text" };

  // "Solution:" under each question is that question's own solution, not the
  // opening of a solutions part.
  const solutions = solutionsLine.exec(line);
  if (solutions && !/^(?:solution|explanation|answer)\s*:$/i.test(line)) {
    const name = solutions[1] ?? solutions[2];
    return name ? { kind: "solutions", section: normaliseSectionName(name) } : { kind: "solutions" };
  }

  const directions = classifyDirections(line);
  if (directions) return directions;

  const label = classifyLabel(line);
  if (label) return label;

  const heading = classifyHeading(line);
  if (heading) return heading;

  return { kind: "text" };
}
