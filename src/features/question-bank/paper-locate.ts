import { classifyLine } from "./line-kind";

// Finds each imported question, and its solution, in the paper it came from.
//
// By wording first: the import already holds every question's words, and those
// do not depend on how a paper is laid out. Numbering is the fallback, for a
// solution that is only a picture or was rewritten. No model is involved.
//
// Works on lines, so the same code serves the text kept with an import (the
// automatic check) and the lines of an open PDF (cutting out the original).

export interface LocateItem {
  body: string;
  parentPosition: number | null;
  position: number;
  sectionName: string;
  set: boolean;
  solution: string;
}

// Lines [from, to) of the paper.
export interface Span {
  from: number;
  to: number;
}

export interface PaperSpot {
  question: Span | null;
  // Worked parts shared by several questions ("Q8 to Q10.") come first.
  solution: Span[];
  // False when only the numbering, not the wording, found it.
  questionByWording: boolean;
  solutionByWording: boolean;
}

export interface LocatedPaper {
  spots: Map<number, PaperSpot>;
  // Where each piece starts, and whose it is.
  starts: Map<number, { part: "question" | "solution"; position: number }>;
}

const minScore = 0.6;
const marker = /\[\[figure:\d+\]\]/g;
const sharedSolution = /^(?:Q|Questions?|Sol(?:ution)?s?)\.?\s*(\d{1,3})\s*(?:to|[-–—]|and|&)\s*(?:Q\.?\s*)?(\d{1,3})\s*(?:[.):]|$)/i;

export function paperTokens(text: string): string[] {
  return text.replace(marker, " ").normalize("NFKC").toLowerCase().match(/\p{L}+|\d+/gu) ?? [];
}

const gramsOf = (tokens: string[]) => tokens.slice(2).map((_, i) => `${tokens[i]} ${tokens[i + 1]} ${tokens[i + 2]}`);

interface Match {
  first: number;
  last: number;
  score: number;
}

export function locatePaper(lines: string[], items: LocateItem[]): LocatedPaper {
  const tokens: string[] = [];
  const lineAt: number[] = [];
  lines.forEach((line, index) => {
    for (const token of paperTokens(line)) {
      tokens.push(token);
      lineAt.push(index);
    }
  });
  const index = new Map<string, number[]>();
  gramsOf(tokens).forEach((gram, at) => {
    const list = index.get(gram);
    if (list) list.push(at);
    else index.set(gram, [at]);
  });

  // The stretch of the paper sharing the most three-word runs with the text.
  // Among near-equal stretches the first one after `after` wins, so a phrase
  // several solutions share goes to the one in turn.
  function find(text: string, after: number, avoid: Span | null): Match | null {
    const grams = gramsOf(paperTokens(text).slice(0, 160));
    if (grams.length < 3) return null;
    const width = Math.ceil(grams.length * 1.4) + 10;
    const hits = grams
      .flatMap((gram, id) => (index.get(gram) ?? []).map((at) => ({ at, id })))
      .filter(({ at }) => !avoid || lineAt[at] < avoid.from || lineAt[at] >= avoid.to)
      .sort((a, b) => a.at - b.at);
    const seen = new Map<number, number>();
    const found: Match[] = [];
    let end = 0;
    for (let start = 0; start < hits.length; start += 1) {
      while (end < hits.length && hits[end].at <= hits[start].at + width) {
        seen.set(hits[end].id, (seen.get(hits[end].id) ?? 0) + 1);
        end += 1;
      }
      found.push({ first: start, last: end, score: seen.size / grams.length });
      const left = (seen.get(hits[start].id) ?? 1) - 1;
      if (left > 0) seen.set(hits[start].id, left);
      else seen.delete(hits[start].id);
    }
    const best = Math.max(0, ...found.map((match) => match.score));
    if (best < minScore) return null;
    // Only the tightest start of the best stretch: later starts score less.
    const near = found.filter((match) => match.score >= best * 0.9);
    const placed = near.map((match) => settle(hits.slice(match.first, match.last), match.score));
    const inTurn = placed.filter((match) => match.first > after);
    const pool = inTurn.length > 0 ? inTurn : placed;
    const top = Math.max(...pool.map((match) => match.score));
    return pool.find((match) => match.score === top) ?? null;
  }

  // A stretch can begin or end on a stray phrase from its neighbour. Where the
  // text really starts is where most of its opening words say it does.
  function settle(hits: Array<{ at: number; id: number }>, score: number): Match {
    const middle = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
    const byId = [...hits].sort((a, b) => a.id - b.id);
    const some = Math.max(3, Math.ceil(byId.length / 4));
    const start = middle(byId.slice(0, some).map(({ at, id }) => at - id));
    const last = middle(byId.slice(-some).map(({ at }) => at));
    return {
      first: lineAt[Math.max(0, start)],
      last: lineAt[Math.min(lineAt.length - 1, last + 2)],
      score,
    };
  }

  const kinds = lines.map((line) => classifyLine(line));
  const title = lines[0]?.trim() ?? "";
  // The label may sit alone just above the first matching words.
  const withLabel = (line: number) => {
    for (let at = line; at >= Math.max(0, line - 2); at -= 1) {
      if (kinds[at].kind === "label" || kinds[at].kind === "directions") return at;
      if (kinds[at].kind !== "text") break;
    }
    return line;
  };

  const questionAt = new Map<number, Match>();
  let after = -1;
  for (const item of items) {
    const match = find(item.body, after, null);
    if (!match) continue;
    questionAt.set(item.position, { ...match, first: withLabel(match.first) });
    after = match.first;
  }
  const solutionAt = new Map<number, Match>();
  after = -1;
  for (const item of items) {
    if (item.set) continue;
    const own = questionAt.get(item.position);
    const match = find(item.solution, after, own ? { from: own.first, to: own.last + 1 } : null);
    if (!match) continue;
    solutionAt.set(item.position, { ...match, first: withLabel(match.first) });
    after = match.first;
  }
  const byWording = { question: new Set(questionAt.keys()), solution: new Set(solutionAt.keys()) };

  // By number, for what the wording did not find: a label with this question's
  // number between its neighbours' places.
  const perSection = new Map<string, number>();
  let overall = 0;
  const numbers = new Map<number, number[]>();
  for (const item of items) {
    if (item.set) continue;
    overall += 1;
    const key = item.sectionName.trim().toLowerCase();
    const number = (perSection.get(key) ?? 0) + 1;
    perSection.set(key, number);
    numbers.set(item.position, [...new Set([number, overall])]);
  }
  const labelNumber = (line: number) => {
    const kind = kinds[line];
    return kind.kind === "label" ? kind.number : null;
  };
  const plain = items.filter((item) => !item.set);
  const byNumber = (places: Map<number, Match>, start: (item: LocateItem) => number) => {
    plain.forEach((item, turn) => {
      if (places.has(item.position)) return;
      const before = plain.slice(0, turn).flatMap((entry) => places.get(entry.position)?.first ?? []);
      const next = plain.slice(turn + 1).flatMap((entry) => places.get(entry.position)?.first ?? []);
      const lo = before.length > 0 ? before[before.length - 1] : start(item);
      const hi = next.length > 0 ? next[0] : lines.length;
      const taken = new Set([...questionAt.values(), ...solutionAt.values()].map((match) => match.first));
      for (const number of numbers.get(item.position) ?? []) {
        for (let line = lo + 1; line < hi; line += 1) {
          if (labelNumber(line) !== number || taken.has(line)) continue;
          places.set(item.position, { first: line, last: line, score: 0 });
          return;
        }
      }
    });
  };
  byNumber(questionAt, () => -1);
  const opener = kinds.findIndex((kind) => kind.kind === "solutions");
  byNumber(solutionAt, (item) => (opener >= 0 ? opener : questionAt.get(item.position)?.last ?? lines.length));

  // A piece ends where the next one starts.
  const starts = new Set([...questionAt.values(), ...solutionAt.values()].map((match) => match.first));
  const cut = (line: number) => {
    if (starts.has(line)) return true;
    const kind = kinds[line];
    if (kind.kind === "heading" || kind.kind === "directions" || kind.kind === "solutions") return true;
    if (kind.kind === "label") return !kind.bare;
    if (title.length >= 6 && lines[line].startsWith(title)) return true;
    return sharedSolution.test(lines[line]);
  };
  const spanOf = (match: Match): Span => {
    let to = match.first + 1;
    while (to < lines.length && (to <= match.last ? starts.has(to) === false : !cut(to))) to += 1;
    return { from: match.first, to };
  };

  const shared = lines.flatMap((line, at) => {
    const range = sharedSolution.exec(line);
    return range ? [{ at, first: Number(range[1]), last: Number(range[2]) }] : [];
  });

  const spots = new Map<number, PaperSpot>();
  for (const item of items) {
    const question = questionAt.get(item.position);
    const solution = solutionAt.get(item.position);
    const solutions = solution ? [spanOf(solution)] : [];
    if (solution) {
      const own = labelNumber(solution.first);
      const range = shared.filter((entry) => entry.at < solution.first).at(-1);
      if (range && own !== null && own >= range.first && own <= range.last) {
        let inside = true;
        for (let line = range.at + 1; line < solution.first; line += 1) {
          const number = labelNumber(line);
          if (starts.has(line) && (number === null || number < range.first || number > range.last)) inside = false;
        }
        if (inside) solutions.unshift(spanOf({ first: range.at, last: range.at, score: 0 }));
      }
    }
    spots.set(item.position, {
      question: question ? spanOf(question) : null,
      questionByWording: byWording.question.has(item.position),
      solution: solutions,
      solutionByWording: byWording.solution.has(item.position),
    });
  }
  const owners: LocatedPaper["starts"] = new Map();
  for (const [position, match] of questionAt) owners.set(match.first, { part: "question", position });
  for (const [position, match] of solutionAt) owners.set(match.first, { part: "solution", position });
  return { spots, starts: owners };
}

// Some papers print a set's chart just above its introduction. When the
// introduction carries none of its own, that chart is shown with it.
export function withPictureAbove(lines: string[], span: Span): Span {
  const picture = (line: string | undefined) => /^\[\[figure:\d+\]\]$/.test(line ?? "");
  if (lines.slice(span.from, span.to).some(picture)) return span;
  let from = span.from;
  while (picture(lines[from - 1])) from -= 1;
  return { from, to: span.to };
}
