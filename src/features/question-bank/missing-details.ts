// What a read of a paper could not find, measured once so the step right after
// reading asks for exactly that and nothing more.
//
// A model reading a paper guesses at marks, section and difficulty for each
// question, but a paper often states none of them. Difficulty is deliberately
// absent from this file: the model's guess is kept and shown as "guessed" on
// review, because difficulty is the one field where a guess is good enough and
// asking would only cost the admin time. Marks and a section are not guessable
// -- a paper that gives neither leaves nothing to read -- so they are what is
// asked for, once, up front.
//
// Pure and dependency-free so it can be tested against what a read really
// returns.

import type { StagedQuestion } from "./import-spec";

export interface MissingDetails {
  // True when there are answerable questions and none carries a marks value.
  // A DI set's passage has placeholder marks, so only its questions count.
  marks: boolean;
  // How many questions came back with no section name at all.
  sectionless: number;
  // Section names the paper used that the bank has no section for, matched by
  // exact name ignoring case and repeated whitespace, deduplicated.
  unknownSections: string[];
}

// What the admin chose for one unknown section: file it under an existing bank
// section, or create a new section of the paper's own name.
export type UnknownSectionChoice = { kind: "under"; section: string } | { kind: "create" };

export interface MissingDetailsAnswers {
  // Marks per correct answer, applied to every question. Empty when marks were
  // not asked for (the read found some).
  marks: string;
  // The section for questions with no section. When the bank is empty, this is
  // the name of a new section. Empty when nothing came back sectionless.
  sectionlessSection: string;
  // Each unknown section name -> file under an existing section, or create a
  // new one of that name.
  unknownSections: Record<string, UnknownSectionChoice>;
}

// The answers handed back when nothing was missing, so the flow moves on.
export const emptyMissingAnswers: MissingDetailsAnswers = {
  marks: "",
  sectionlessSection: "",
  unknownSections: {},
};

function key(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

// The form enforces the range and step. Write the number in the decimal format
// the import review accepts, including when a browser accepts exponent notation.
export function normaliseMissingMarks(raw: string): string {
  const number = Number(raw);
  if (!Number.isFinite(number) || number < 0.01 || number > 100) return "";
  return String(Number(number.toFixed(2)));
}

export function findMissing(items: StagedQuestion[], bankSections: string[]): MissingDetails {
  let hasAnswerable = false;
  let hasMarks = false;
  let sectionless = 0;
  const unknownSections: string[] = [];
  const bank = new Set(bankSections.map(key));
  const seen = new Set<string>();

  for (const item of items) {
    if (item.type !== "di_stimulus") {
      hasAnswerable = true;
      if (item.marks.trim() !== "") hasMarks = true;
    }

    const section = item.sectionName.trim().replace(/\s+/g, " ");
    if (section === "") {
      sectionless += 1;
    } else if (!bank.has(key(section)) && !seen.has(key(section))) {
      seen.add(key(section));
      unknownSections.push(section);
    }
  }

  return { marks: hasAnswerable && !hasMarks, sectionless, unknownSections };
}
