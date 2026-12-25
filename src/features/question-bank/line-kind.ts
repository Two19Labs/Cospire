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
// "Sol.2 Vertical movement" (a dot before the number) needs nothing after it.
const solutionPrefix = /^(?:(?:Solution|Sol|Answer|Ans)\.\s*(\d{1,3})(?:[.):](?!\d)|\s|$)|(?:Solution|Sol|Answer|Ans)\s*(\d{1,3})\s*(?:[.):](?!\d)|$))/i;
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
  "critical reasoning",
]);

// An unknown heading must be all capitals and name a subject. Papers print
// answers and tables in capitals too ("FOREST", "RED VIOLET WHITE", "NAME CITY
// CAR", "FOLLOWS"), and a stray one renamed every later picture's section.
const capsHeading = /^[A-Z][A-Z &]*$/;
const subjectWord = /\b(?:DILR|LRDI|VARC|APTITUDE|REASONING|INTERPRETATION|QUANT\w*|VERBAL|COMPREHENSION|ABILITY|ENGLISH|MATH\w*|ARITHMETIC|GENERAL KNOWLEDGE|AWARENESS)\b/;
// "Section I: Passage-Based Critical Reasoning": a part of a section. Only the
// one naming a known section counts; "Section II: Problem-Based Reasoning"
// stays inside it.
const partHeading = /^section\s+[ivx\d]+\s*[:.\-–]\s*(.+)$/i;

// "Directions for Question 1:": a chart shared by a set of one.
const singleDirection = /^directions?\s+for\s+(?:the\s+)?(?:questions?|Q)\s*(?:nos?\.?|\.)?\s*(\d{1,3})\s*(?:[:.\-–]|$)/i;
// "Section 3: Data Interpretation (10 questions)": the count is not the name.
const questionCount = /\s*[([]\s*\d{1,3}\s*(?:questions?|qs?|marks?)\s*[)\]]\s*$/i;

function labelNumber(raw: string): number | null {
  const number = Number(raw);
  return number >= 1 && number <= 300 ? number : null;
}

function classifyHeading(line: string): LineKind | null {
  const collapsed = line.replace(/\s+/g, " ").replace(questionCount, "");
  if (knownSections.has(collapsed.toLowerCase())) {
    return { kind: "heading", section: normaliseSectionName(collapsed) };
  }
  if (line.length <= 40 && capsHeading.test(line) && subjectWord.test(line)) {
    return { kind: "heading", section: line };
  }
  const part = partHeading.exec(collapsed);
  if (part) {
    const known = [...knownSections].find((name) => name.length > 3 && part[1].toLowerCase().endsWith(name));
    if (known) return { kind: "heading", section: normaliseSectionName(known) };
  }
  return null;
}

function classifyDirections(line: string): LineKind | null {
  if (!directionLead.test(line)) return null;
  const match = questionRange.exec(line);
  if (!match) {
    const single = singleDirection.exec(line);
    const number = single ? labelNumber(single[1]) : null;
    return number === null ? null : { kind: "directions", first: number, last: number };
  }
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
    const number = labelNumber(solutionMatch[1] ?? solutionMatch[2] ?? "");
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
    if (number !== null) return { kind: "label", number, solution: false, bare: true };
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
