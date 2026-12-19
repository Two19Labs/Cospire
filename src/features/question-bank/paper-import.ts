// What a paper import carries between its steps (M2): the staged rows as the
// admin has edited them, and the questions that still need a person.
//
// Pure, so the popup, the server action that approves it and the tests agree on
// what "flagged" means. The staged rows in `question_imports` are never edited;
// the admin's corrections live in `PaperItem.parsed` and travel to the server
// once, when the import is approved, where each is validated again.

import { matchSection, reviewProblems } from "./import-review";
import type { MissingDetailsAnswers } from "./missing-details";
import type { StagedQuestion } from "./import-spec";
import { formatQuestionId } from "./question-id";

// What to do with a question the bank may already hold, when it is not the same
// with certainty: link it to that question, save it as a corrected version of
// it, or add it as a question of its own.
export type PaperDecision = { kind: "add" } | { kind: "into" | "link"; questionId: number };

export interface PaperItem {
  id: number;
  // The paper's own name for it: "Logical Reasoning, Q1 (16th overall)".
  label: string;
  parsed: StagedQuestion | null;
  position: number;
  questionId: number | null;
  status: "approved" | "pending_review" | "rejected";
  decision?: PaperDecision;
  // A warning the admin has looked at and accepted, such as a missing figure.
  seen?: boolean;
  skipped?: boolean;
}

export interface PaperSettings {
  allowMobile: boolean;
  durationMinutes: string;
  instructions: string;
  maxAttempts: string;
  negativeMarking: string;
  negativeTypes: string[];
  proctoring: boolean;
  // Minutes per section name; used only when `sectional`.
  sectionMinutes: Record<string, string>;
  sectional: boolean;
  title: string;
}

export interface PaperBatch {
  // Text of the bank questions a duplicate may be, by question id.
  bankTexts: Record<number, string>;
  batchId: string;
  documentName: string;
  imageUrls: Record<string, string>;
  items: PaperItem[];
  // Sections the admin chose to create for names the bank lacks; made on approval.
  newSections: string[];
  // The ARS round the mock links itself to, when the import started from one.
  roundName: string | null;
  sections: Array<{ id: number; name: string }>;
  topics: string[];
}

export interface PaperData extends PaperBatch {
  // How many of the paper's pictures landed on a question, and which did not.
  figures?: { placed: number; total: number; unplaced: number[] };
  // The question the admin jumped to from the list of what needs them.
  focus?: number;
  settings: PaperSettings;
}

export type FlagKind = "decision" | "figure" | "problem" | "unreadable";

export interface PaperFlag {
  kind: FlagKind;
  reason: string;
}

const figureNote = /not taken out of the document/;

function allSections(data: Pick<PaperBatch, "newSections" | "sections">) {
  return [...data.sections, ...data.newSections.map((name, index) => ({ id: -(index + 1), name }))];
}

// Sets the admin linked to one the bank holds: their sub-questions are linked
// with them and need no review of their own.
function linkedSets(items: PaperItem[]): Set<number> {
  return new Set(items.flatMap((item) => (item.decision?.kind === "link" && item.parsed?.type === "di_stimulus" ? [item.position] : [])));
}

export function pendingItems(items: PaperItem[]): PaperItem[] {
  return items.filter((item) => item.status === "pending_review" && !item.skipped);
}

export function duplicateReason(item: PaperItem): string | null {
  const verdict = item.parsed?.duplicate;
  if (verdict?.kind !== "possible") return null;
  const first = verdict.candidates[0];
  if (!first) return "Might be the same as a question you already have.";
  const percent = `${Math.round(first.similarity * 100)}% similar`;
  const where = first.source === "bank" ? `${formatQuestionId(first.questionId)} in the bank` : `question ${first.position + 1} of this paper`;
  return `Might be the same as ${where} (${percent}).`;
}

// What is wrong with this question, if anything, in one line.
export function paperFlag(item: PaperItem, data: PaperData, orgId: number, linked = linkedSets(data.items)): PaperFlag | null {
  if (item.status !== "pending_review" || item.skipped) return null;
  const parsed = item.parsed;
  if (!parsed) return { kind: "unreadable", reason: "Could not be read as a question." };
  if (parsed.parentPosition !== null && linked.has(parsed.parentPosition)) return null;

  const kind = parsed.duplicate?.kind;
  if (kind === "same" || kind === "repeat") return null;
  if (kind === "possible" && parsed.parentPosition === null && !item.decision) {
    return { kind: "decision", reason: duplicateReason(item) ?? "Might already be in the bank." };
  }
  if (item.decision?.kind === "link") return null;

  const problems = reviewProblems(parsed, matchSection(parsed.sectionName, allSections(data)), orgId);
  if (problems.length > 0) {
    return { kind: "problem", reason: problems.length === 1 ? problems[0] : `${problems[0]} (and ${problems.length - 1} more)` };
  }
  const note = parsed.notes.find((text) => figureNote.test(text));
  if (note && !item.seen) return { kind: "figure", reason: note };
  return null;
}

export function paperFlags(data: PaperData, orgId: number) {
  const linked = linkedSets(data.items);
  const flagged = data.items.flatMap((item) => {
    const flag = paperFlag(item, data, orgId, linked);
    return flag ? [{ flag, item }] : [];
  });
  // A jump from the list of what needs the admin puts that question first.
  return flagged.sort((a, b) => Number(b.item.position === data.focus) - Number(a.item.position === data.focus) || a.item.position - b.item.position);
}

// The one-line state of a question in the review list.
export function paperStatus(item: PaperItem, data: PaperData, orgId: number): "error" | "ok" | "warn" {
  if (item.status === "rejected" || item.skipped) return "warn";
  if (item.status === "approved") return "ok";
  const flag = paperFlag(item, data, orgId);
  return flag ? "error" : "ok";
}

export function defaultPaperSettings(title: string, sections: Array<{ minutes: number | null; name: string }>): PaperSettings {
  const timed = sections.length > 0 && sections.every((section) => section.minutes !== null);
  return {
    allowMobile: true,
    durationMinutes: String(timed ? sections.reduce((sum, section) => sum + (section.minutes ?? 0), 0) : 120),
    instructions: "",
    maxAttempts: "1",
    negativeMarking: "0.33",
    negativeTypes: ["mcq", "mcq_multi"],
    proctoring: true,
    sectionMinutes: Object.fromEntries(sections.map((section) => [section.name, section.minutes === null ? "" : String(section.minutes)])),
    sectional: timed,
    title,
  };
}

// The paper's sections in the order its questions first use them, with how many
// answerable questions each holds (a DI set counts its sub-questions).
export function paperSections(items: PaperItem[]): Array<{ minutes: number | null; name: string; questions: number }> {
  const sections: Array<{ minutes: number | null; name: string; questions: number }> = [];
  for (const item of items) {
    const parsed = item.parsed;
    if (!parsed || item.status === "rejected" || item.skipped) continue;
    const name = parsed.sectionName.trim().replace(/\s+/g, " ");
    let section = sections.find((entry) => entry.name.toLowerCase() === name.toLowerCase());
    if (!section) {
      section = { minutes: null, name, questions: 0 };
      sections.push(section);
    }
    section.minutes ??= parsed.sectionMinutes ?? null;
    if (parsed.type !== "di_stimulus") section.questions += 1;
  }
  return sections;
}

const nameKey = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

// The answers to "what the read could not find" written onto the questions: one
// marks value where the paper gave none, a section for those with none, and what
// to do with each section name the bank lacks.
export function applyMissingAnswers(data: PaperData, answers: MissingDetailsAnswers): PaperData {
  const created = new Set(data.newSections);
  const bank = new Set(data.sections.map((section) => nameKey(section.name)));
  const rename = (name: string): string => {
    const choice = answers.unknownSections[name];
    if (choice?.kind === "under") return choice.section;
    if (choice?.kind === "create") created.add(name);
    return name;
  };
  const sectionless = answers.sectionlessSection.trim();
  if (sectionless && !bank.has(nameKey(sectionless))) created.add(sectionless);

  const items = data.items.map((item) => {
    const parsed = item.parsed;
    if (!parsed || item.status !== "pending_review") return item;
    const key = nameKey(parsed.sectionName);
    const sectionName = key === "" ? sectionless || parsed.sectionName : answers.unknownSections[parsed.sectionName.trim().replace(/\s+/g, " ")] ? rename(parsed.sectionName.trim().replace(/\s+/g, " ")) : parsed.sectionName;
    const marks = parsed.type !== "di_stimulus" && parsed.marks === "" ? answers.marks : parsed.marks;
    return { ...item, parsed: { ...parsed, marks, sectionName } };
  });
  return { ...data, items, newSections: [...created] };
}

export function updateItem(data: PaperData, position: number, patch: Partial<PaperItem>): PaperData {
  return { ...data, items: data.items.map((item) => (item.position === position ? { ...item, ...patch } : item)) };
}

// "Quants, Q4 (4th overall)" -> "4": the short name the index column shows.
export function shortLabel(label: string): string {
  return label.match(/\((\d+)\w{2} overall\)/)?.[1] ?? (/^Question (\d+)/.exec(label)?.[1] ?? "DI");
}
