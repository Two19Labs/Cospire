// Recognising a question the bank already holds (decisions D22-D24).
//
// No model is involved. The database compares texts
// (`public.find_question_matches`): equal normalised text, or trigram
// similarity above a threshold. This file decides what each match means:
//
//   - **same**: the text is equal AND the type, the options in order, the key
//     and the pictures are equal. Linked to the existing question
//     automatically, with nothing changed.
//   - **repeat**: the same, but against an earlier question in this paper. It
//     takes whatever that one becomes.
//   - **possible**: anything else that matched. A person decides: same
//     question, corrected version, or a different question (D24). **Nothing
//     links on similarity alone** (O3).
//   - **new**: nothing matched.
//
// A DI set is all or nothing (28 Sept D4): it links only when its passage and
// every sub-question, in order, are the same as an existing set's. Anything
// less is never linked automatically, because linking part of it would change
// what the set holds in mocks already sat. A set that resembles one with the
// same number of sub-questions, each resembling its counterpart, is "possible":
// a person links it whole or approves it as a different set. Its sub-questions
// are "new" and decided with it. Any other resemblance is new, with a note.
//
// Pure, so every case in the decision table is unit tested without a database.

import { parseNumericalAnswer } from "./numerical";
import { formatQuestionId } from "./question-id";

export const similarityThreshold = 0.5;
const maxCandidates = 3;

// One row of `find_question_matches`.
export interface TextMatch {
  inputIndex: number;
  kind: "bank" | "paper";
  // A question id for "bank"; an earlier input index for "paper".
  ref: number;
  sameText: boolean;
  similarity: number;
}

// Everything besides the text that must be equal for "same".
export interface Comparable {
  images: string[];
  key: string[];
  options: string[];
  tolerance: string;
  type: string;
}

export type Difference = "answer" | "options" | "picture" | "questions" | "wording";

export type Candidate =
  // `differs` names what is not the same as that bank question; none is an exact
  // match. Absent on a paper staged before it was recorded.
  | { differs?: Difference[]; questionId: number; sameText: boolean; similarity: number; source: "bank" }
  | { position: number; sameText: boolean; similarity: number; source: "paper" };

export type Verdict =
  | { kind: "new"; note?: string }
  | { kind: "same"; questionId: number }
  | { kind: "repeat"; position: number }
  | { kind: "possible"; candidates: Candidate[] };

// Option texts compared as a reader would: case and spacing ignored, order
// kept. Options in a different order are a different question to a student who
// answers by letter, so they are flagged rather than linked.
export function canonicalOptions(texts: string[]): string[] {
  return texts.map((text) => text.toLowerCase().replace(/\s+/g, " ").trim());
}

// A choice key as the indices of the correct options, sorted.
export function choiceKey(indices: number[]): string[] {
  return [...new Set(indices)].sort((a, b) => a - b).map(String);
}

// A numerical key as the values it accepts, so "0.5" and "1/2" are one key. A
// form the parser cannot read is kept as written rather than dropped.
export function numericalKey(accepted: string[]): string[] {
  const values = accepted.map((form) => {
    const value = parseNumericalAnswer(form);
    return value ? `${value.numerator}/${value.denominator}` : form.trim();
  });
  return [...new Set(values)].sort();
}

function sameList(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

export function sameQuestion(a: Comparable, b: Comparable): boolean {
  return (
    a.type === b.type &&
    sameList(a.options, b.options) &&
    sameList(a.key, b.key) &&
    a.tolerance === b.tolerance &&
    sameList(a.images, b.images)
  );
}

// Looser than `sameQuestion` only in how an option is typed (quotes, dashes, a
// closing full stop). The answer, the pictures and every word still have to match.
const looseOption = (text: string) => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—−]/g, "-").replace(/[.;]$/, "").trim();

export function differences(paper: Comparable, bank: Comparable, sameText: boolean): Difference[] {
  const found: Difference[] = [];
  if (!sameText) found.push("wording");
  if (paper.type !== bank.type || !sameList(paper.options.map(looseOption), bank.options.map(looseOption))) found.push("options");
  if (!sameList(paper.key, bank.key) || paper.tolerance !== bank.tolerance) found.push("answer");
  if (!sameList(paper.images, bank.images)) found.push("picture");
  return found;
}

// A text in runs, each marked when its words are not in `other`, in order.
export function diffWords(text: string, other: string): Array<{ differs: boolean; text: string }> {
  const words = text.split(/\s+/).filter(Boolean);
  const theirs = other.toLowerCase().split(/\s+/).filter(Boolean);
  const mine = words.map((word) => word.toLowerCase());
  // Longest common subsequence, filled from the end.
  const table = Array.from({ length: mine.length + 1 }, () => new Array<number>(theirs.length + 1).fill(0));
  for (let i = mine.length - 1; i >= 0; i -= 1) {
    for (let j = theirs.length - 1; j >= 0; j -= 1) {
      table[i][j] = mine[i] === theirs[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const runs: Array<{ differs: boolean; text: string }> = [];
  for (let i = 0, j = 0; i < mine.length;) {
    if (j < theirs.length && mine[i] !== theirs[j] && table[i][j + 1] >= table[i + 1][j]) {
      j += 1;
      continue;
    }
    const differs = mine[i] !== theirs[j];
    if (!differs) j += 1;
    const last = runs.at(-1);
    if (last && last.differs === differs) last.text += ` ${words[i]}`;
    else runs.push({ differs, text: words[i] });
    i += 1;
  }
  return runs;
}

// One question of the paper, as the matcher sees it.
export interface PaperEntry {
  comparable: Comparable;
  // For a DI sub-question, the position of its passage; null otherwise.
  parentPosition: number | null;
  position: number;
}

export interface BankSet {
  // The set's sub-questions in id order, each with what "same" compares.
  children: Array<{ comparable: Comparable; id: number }>;
}

export interface MatchContext {
  bank: Map<number, Comparable>;
  // Keyed by the passage's question id.
  bankSets: Map<number, BankSet>;
  matches: TextMatch[];
}

function candidatesFor(position: number, matches: TextMatch[], positionOfInput: (index: number) => number, differs: (match: TextMatch) => Difference[] | undefined): Candidate[] {
  return matches
    .filter((match) => match.inputIndex === position)
    .sort((a, b) => Number(b.sameText) - Number(a.sameText) || b.similarity - a.similarity || a.ref - b.ref)
    .slice(0, maxCandidates)
    .map((match) =>
      match.kind === "bank"
        ? { differs: differs(match), questionId: match.ref, sameText: match.sameText, similarity: match.similarity, source: "bank" as const }
        : { position: positionOfInput(match.ref), sameText: match.sameText, similarity: match.similarity, source: "paper" as const },
    );
}

// Decides every entry. Input indices in `matches` are positions in `entries`.
export function judgePaper(entries: PaperEntry[], context: MatchContext): Map<number, Verdict> {
  const verdicts = new Map<number, Verdict>();
  const positionOf = (index: number) => entries[index]?.position ?? index;
  const byPosition = new Map(entries.map((entry, index) => [entry.position, { entry, index }]));
  const matchesOf = (index: number) => context.matches.filter((match) => match.inputIndex === index);
  const childrenOf = new Map<number, number[]>();
  entries.forEach((entry, index) => {
    if (entry.parentPosition !== null) childrenOf.set(entry.parentPosition, [...(childrenOf.get(entry.parentPosition) ?? []), index]);
  });

  entries.forEach((entry, index) => {
    if (entry.parentPosition !== null) return; // decided with its set

    if (entry.comparable.type === "di_stimulus") {
      const children = childrenOf.get(entry.position) ?? [];
      const linked = matchesOf(index)
        .filter((match) => match.kind === "bank" && match.sameText)
        .map((match) => match.ref)
        .sort((a, b) => a - b)
        .find((setId) => {
          const set = context.bankSets.get(setId);
          const passage = context.bank.get(setId);
          if (!set || !passage || !sameQuestion(entry.comparable, passage) || set.children.length !== children.length) return false;
          return children.every((childIndex, order) => {
            const bankChild = set.children[order];
            const textEqual = matchesOf(childIndex).some((match) => match.kind === "bank" && match.ref === bankChild.id && match.sameText);
            return textEqual && sameQuestion(entries[childIndex].comparable, bankChild.comparable);
          });
        });

      if (linked !== undefined) {
        const set = context.bankSets.get(linked)!;
        verdicts.set(entry.position, { kind: "same", questionId: linked });
        children.forEach((childIndex, order) => verdicts.set(entries[childIndex].position, { kind: "same", questionId: set.children[order].id }));
        return;
      }

      // A set that resembles one with as many sub-questions, each resembling its
      // counterpart in order, is for a person to decide: same set, or different.
      const candidates = matchesOf(index)
        .filter((match) => {
          const set = match.kind === "bank" ? context.bankSets.get(match.ref) : undefined;
          return (
            set !== undefined &&
            set.children.length === children.length &&
            children.every((childIndex, order) => matchesOf(childIndex).some((own) => own.kind === "bank" && own.ref === set.children[order].id))
          );
        })
        .sort((a, b) => Number(b.sameText) - Number(a.sameText) || b.similarity - a.similarity || a.ref - b.ref)
        .slice(0, maxCandidates)
         .map((match) => {
          const set = context.bankSets.get(match.ref)!;
          const passage = context.bank.get(match.ref);
          const found = passage ? differences(entry.comparable, passage, match.sameText) : undefined;
          children.forEach((childIndex, order) => {
            const bankChild = set.children[order];
            const same = matchesOf(childIndex).some((own) => own.kind === "bank" && own.ref === bankChild.id && own.sameText);
            for (const difference of differences(entries[childIndex].comparable, bankChild.comparable, same)) {
              if (found && !found.includes(difference)) found.push(difference);
            }
          });
          return { differs: found, questionId: match.ref, sameText: match.sameText, similarity: match.similarity, source: "bank" as const };
        });
      if (candidates.length > 0) {
        verdicts.set(entry.position, { kind: "possible", candidates });
        for (const childIndex of children) verdicts.set(entries[childIndex].position, { kind: "new" });
        return;
      }

      const resembles = matchesOf(index).filter((match) => match.kind === "bank").sort((a, b) => b.similarity - a.similarity)[0];
      const note = resembles
        ? `This passage resembles an existing set, ${formatQuestionId(resembles.ref)}, but not every part matches, so it is imported as a new set.`
        : undefined;
      verdicts.set(entry.position, note ? { kind: "new", note } : { kind: "new" });
      for (const childIndex of children) verdicts.set(entries[childIndex].position, { kind: "new" });
      return;
    }

    const own = matchesOf(index);
    const exactBank = own
      .filter((match) => match.kind === "bank" && match.sameText)
      .map((match) => match.ref)
      .sort((a, b) => a - b)
      .find((id) => {
        const bank = context.bank.get(id);
        return bank !== undefined && sameQuestion(entry.comparable, bank);
      });
    if (exactBank !== undefined) {
      verdicts.set(entry.position, { kind: "same", questionId: exactBank });
      return;
    }

    const exactEarlier = own
      .filter((match) => match.kind === "paper" && match.sameText)
      .map((match) => match.ref)
      .sort((a, b) => a - b)
      .find((earlier) => {
        const other = entries[earlier];
        return other !== undefined && other.parentPosition === null && sameQuestion(entry.comparable, other.comparable);
      });
    if (exactEarlier !== undefined) {
      verdicts.set(entry.position, { kind: "repeat", position: positionOf(exactEarlier) });
      return;
    }

    // A sub-question of an earlier set is not offered: it can only be reached
    // through its own set, so it is not a candidate for a standalone question.
    const candidates = candidatesFor(index, context.matches, positionOf, (match) => {
      const bank = context.bank.get(match.ref);
      return bank && differences(entry.comparable, bank, match.sameText);
    }).filter(
      (candidate) => candidate.source === "bank" || byPosition.get(candidate.position)?.entry.parentPosition === null,
    );
    verdicts.set(entry.position, candidates.length > 0 ? { kind: "possible", candidates } : { kind: "new" });
  });

  return verdicts;
}
