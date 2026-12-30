import type { StagedQuestion } from "./import-spec";
import { locatePaper, paperTokens, type LocateItem, type PaperSpot, type Span } from "./paper-locate";

// The automatic check: every imported question compared with the paper it came
// from, by fixed rules. It never corrects anything. It names what differs, and
// the admin decides with the original beside it.

export interface CheckItem {
  // The paper's own name for it (`labelPaperItems`), which holds the section it was read from.
  label?: string;
  parsed: StagedQuestion | null;
  position: number;
}

const letters = "ABCDEFGHIJ";
const figureMarker = /\[\[figure:(\d+)\]\]/g;
const answerLetter = /\b(?:correct\s+(?:option|answer|choice)|answer|ans)\b\.?\s*(?:is\s*)?[:\-–]?\s*(?:option\s*)?\(?([A-Ja-j])\)?(?![\p{L}\d])/giu;
const questionLabel = /^(?:Q|Question)\s*\.?\s*(\d{1,3})\b(?!\s*(?:to|[-–—]|and|&)\s*(?:Q\.?\s*)?\d)/i;
const answerLine = /^\s*(?:correct\s+(?:option|answer|choice)|answer|ans)\b\.?\s*(?:is\s*)?[:\-–]/i;
const keyLetter = /^(?:Q|Question)\s*\.?\s*\d{1,3}\s*[-–—:]\s*\(?([A-Ja-j])\)?\s*$/i;
const levels = /^\s*(?:Q\S*\s*\d*\s*[.):]?|\d{1,3}[.)])\s*[([]\s*(easy|medium|moderate|hard|difficult)\s*[)\]]/i;
// Words the paper has in a row and the import does not: a lost table or line.
const lostRun = 6;

const labelled = /^(?:(.*), )?(?:Q\d+ \(\d+\w{2} overall\)|DI set before question \d+)$|^Question \d+$/;

// A question is found by its number inside its section, so this has to be the
// section it had in the paper, not the one the admin has since moved it to.
function paperSection({ label, parsed }: CheckItem): string {
  const match = labelled.exec(label ?? "");
  return match ? match[1] ?? "" : parsed?.sectionName ?? "";
}

export function locateItems(items: ReadonlyArray<CheckItem>): LocateItem[] {
  return items.flatMap(({ label, parsed, position }) =>
    parsed
      ? [{ body: parsed.body, parentPosition: parsed.parentPosition, position, sectionName: paperSection({ label, parsed, position }), set: parsed.type === "di_stimulus", solution: parsed.solution }]
      : [],
  );
}

const compact = (text: string) =>
  text.replace(figureMarker, "").normalize("NFKC").toLowerCase().replace(/[−–—]/g, "-").replace(/[^\p{L}\p{N}\-+./%]/gu, "");

function figuresIn(text: string): number[] {
  return [...text.matchAll(figureMarker)].map((match) => Number(match[1]));
}

// How much of the import's wording is the paper's, and the longest stretch of
// the paper's words, in order, that the import lacks.
function compareWording(paper: string, imported: string): { kept: number; lost: string | null } {
  const have = paperTokens(imported);
  const words = paperTokens(paper.split("\n").filter((line) => !answerLine.test(line)).join("\n"));
  const pairsOf = (tokens: string[]) => tokens.slice(1).map((token, i) => `${tokens[i]} ${token}`);
  const imports = new Set(pairsOf(have));
  const papers = new Set(pairsOf(words));
  let best: [number, number] = [0, 0];
  let from = 0;
  for (let i = 1; i <= words.length; i += 1) {
    if (i < words.length && !imports.has(`${words[i - 1]} ${words[i]}`)) continue;
    if (i - from > best[1] - best[0]) best = [from, i];
    from = i;
  }
  return {
    kept: imports.size === 0 ? 1 : [...imports].filter((pair) => papers.has(pair)).length / imports.size,
    lost: best[1] - best[0] >= lostRun ? words.slice(best[0], Math.min(best[1], best[0] + 8)).join(" ") : null,
  };
}

export interface PaperFinding {
  // "needs": the admin has to look. "note": shown beside the question only,
  // such as a solution the AI put in its own words.
  level: "needs" | "note";
  // Where a picture sits, rather than what the text says.
  picture?: boolean;
  text: string;
}

interface Place {
  part: "question" | "solution";
  position: number;
}

const needs = (text: string): PaperFinding => ({ level: "needs", text });
const note = (text: string): PaperFinding => ({ level: "note", text });

export function paperLines(sourceText: string): string[] {
  return sourceText.split("\n").map((line) => line.trim()).filter(Boolean);
}

export function checkPaper(sourceText: string, items: ReadonlyArray<CheckItem>): Map<number, PaperFinding[]> {
  const lines = paperLines(sourceText);
  const { spots, starts } = locatePaper(lines, locateItems(items));
  const textOf = (span: Span) => lines.slice(span.from, span.to).join("\n");
  const result = new Map<number, PaperFinding[]>();
  for (const { parsed, position } of items) {
    const spot = spots.get(position);
    if (parsed && spot) result.set(position, checkQuestion(parsed, spot, textOf));
  }

  // Pictures. The paper's place for one is the piece it sits in. A picture
  // right above a piece may equally be that piece's: papers print a tall
  // picture with its number beside the foot.
  const places = new Map<number, Place[]>();
  lines.forEach((line, at) => {
    const n = figuresIn(line)[0];
    if (n === undefined) return;
    const own = items.flatMap(({ position }): Place[] => {
      const spot = spots.get(position);
      const inside = (span: Span | null) => span !== null && at >= span.from && at < span.to;
      if (inside(spot?.question ?? null)) return [{ part: "question", position }];
      return spot?.solution.some(inside) ? [{ part: "solution", position }] : [];
    });
    let below = at + 1;
    while (below < lines.length && figuresIn(lines[below]).length > 0) below += 1;
    const next = starts.get(below);
    places.set(n, next ? [...own, next] : own);
  });
  const holders = new Map<number, Place[]>();
  for (const { parsed, position } of items) {
    for (const n of parsed?.figures ?? []) holders.set(n, [...(holders.get(n) ?? []), { part: "question", position }]);
    for (const n of parsed?.solutionFigures ?? []) holders.set(n, [...(holders.get(n) ?? []), { part: "solution", position }]);
  }
  for (const [n, held] of holders) {
    const allowed = places.get(n) ?? [];
    if (allowed.length === 0) continue;
    const wrong = held.filter((holder) => !allowed.some((place) => place.part === holder.part && place.position === holder.position));
    for (const holder of wrong) result.get(holder.position)?.push({ level: "needs", picture: true, text: `Figure ${n} is on this ${holder.part}, but the paper has it somewhere else.` });
    if (wrong.length === held.length) result.get(allowed[0].position)?.push({ level: "needs", picture: true, text: `Figure ${n} is with this ${allowed[0].part} in the paper, but was put somewhere else.` });
  }
  return result;
}

function checkQuestion(parsed: StagedQuestion, spot: PaperSpot, textOf: (span: Span) => string): PaperFinding[] {
  if (!spot.question) return [needs("This question was not found in the paper. Compare it with the original.")];
  const found: PaperFinding[] = [];
  const paper = textOf(spot.question);
  const worked = spot.solution.map(textOf).join("\n");

  if (!spot.questionByWording) found.push(needs("The question's wording differs from the paper."));
  else {
    const inPaper = new Set(paperTokens(paper));
    const odd = [...new Set(paperTokens(parsed.body).filter((token) => /^\d+$/.test(token) && !inPaper.has(token)))];
    if (odd.length > 0) found.push(needs(`The question says ${odd.slice(0, 3).join(", ")}, which the paper does not.`));
  }

  const squashed = compact(paper);
  const missing = parsed.options.flatMap((option, index) => (option.trim() && !squashed.includes(compact(option)) ? [letters[index]] : []));
  if (missing.length > 0) found.push(needs(`Option ${missing.join(", ")} differs from the paper.`));

  const level = levels.exec(paper.split("\n").find((line) => levels.test(line)) ?? "")?.[1]?.toLowerCase();
  const wanted = level === "moderate" ? "medium" : level === "difficult" ? "hard" : level;
  if (wanted && parsed.type !== "di_stimulus" && parsed.difficulty && parsed.difficulty !== wanted) {
    found.push(needs(`The paper says ${wanted}, the import says ${parsed.difficulty}.`));
  }

  if (parsed.type === "di_stimulus") return found;
  if (spot.solution.length === 0) {
    if (parsed.solution.trim() || (parsed.solutionFigures ?? []).length > 0) found.push(needs("The solution was not found in the paper. Compare it with the original."));
    return found;
  }
  if (parsed.type === "mcq" && parsed.correctOptions.length === 1) {
    const own = textOf(spot.solution[spot.solution.length - 1]);
    const said = keyLetter.exec(own.split("\n")[0])?.[1] ?? [...own.matchAll(answerLetter)].at(-1)?.[1];
    const imported = letters[parsed.correctOptions[0]];
    if (said && said.toUpperCase() !== imported) found.push(needs(`The paper's answer is ${said.toUpperCase()}, the import says ${imported}.`));
  }
  if (parsed.solution.trim()) {
    const { kept, lost } = compareWording(worked, parsed.solution);
    // A near-copy with a hole in it lost something; a rewrite is a rewrite.
    if (lost && kept >= 0.85) found.push(needs(`The paper's solution also has: “${lost} …”.`));
    else if (lost || !spot.solutionByWording) found.push(note("The solution is worded differently from the paper."));
  }
  return found;
}

// Question numbers printed among a section's questions that no imported one
// carries: a question the AI left out altogether.
export function missedQuestions(sourceText: string, items: ReadonlyArray<CheckItem>): string[] {
  const lines = paperLines(sourceText);
  const { spots } = locatePaper(lines, locateItems(items));
  const numberAt = (line: number) => Number(questionLabel.exec(lines[line])?.[1] ?? 0);
  const found = items
    .flatMap(({ parsed, position }) => {
      const span = spots.get(position)?.question;
      return parsed && span ? [{ set: parsed.type === "di_stimulus", section: parsed.sectionName.trim().toLowerCase(), span }] : [];
    })
    .sort((a, b) => a.span.from - b.span.from);
  if (found.length === 0) return [];
  const taken = new Set(found.map(({ section, span }) => `${section} ${numberAt(span.from)}`));
  const covered = [...spots.values()].flatMap((spot) => [...(spot.question ? [spot.question] : []), ...spot.solution]);
  const missed: string[] = [];
  for (let at = 0; at < found[found.length - 1].span.to; at += 1) {
    const number = numberAt(at);
    if (number === 0 || covered.some((span) => at >= span.from && at < span.to)) continue;
    const section = (found.filter(({ span }) => span.from <= at).at(-1) ?? found[0]).section;
    if (taken.has(`${section} ${number}`)) continue;
    // "Question 9", a table, and only then the question's own words.
    let next = at + 1;
    while (next < lines.length && numberAt(next) === 0) next += 1;
    if (found.some(({ set, span }) => !set && span.from > at && span.from < next)) continue;
    missed.push(lines[at].length > 80 ? `${lines[at].slice(0, 80)}…` : lines[at]);
  }
  return missed;
}
