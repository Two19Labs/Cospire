// What a paper import carries between its steps (M2): the staged rows as the
// admin has edited them, and the questions that still need a person.
//
// Pure, so the popup, the server action that approves it and the tests agree on
// what "flagged" means. The staged rows in `question_imports` are never edited;
// the admin's corrections live in `PaperItem.parsed` and travel to the server
// once, when the import is approved, where each is validated again.

import { moveTo } from "@/shared/ui/reorder";

import { matchSection, reviewProblems } from "./import-review";
import type { MissingDetailsAnswers } from "./missing-details";
import { labelPaperItems, normaliseSectionName, type StagedQuestion } from "./import-spec";
import { checkPaper, missedQuestions, type PaperFinding } from "./paper-check";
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
  // The admin has looked at this question's picture warning itself. Kept apart
  // from `seen`, which any other edit sets: choosing a section must not dismiss
  // a picture warning nobody was shown.
  pictureChecked?: boolean;
  // The admin has seen where this question differs from the paper. Kept apart
  // for the same reason.
  checked?: boolean;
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
  // V2: the paper's top-level positions in the admin's order. Unset keeps paper order.
  order?: number[];
}

export interface PaperBatch {
  // Text of the bank questions a duplicate may be, by question id.
  // The options of those bank questions, so the two can be compared whole.
  bankOptions: Record<number, string[]>;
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
  // The paper's extracted text, saved with the import, for the source viewer.
  sourceText?: string;
}

export interface PaperData extends PaperBatch {
  // How many of the paper's pictures landed on a question, and which did not.
  figures?: {
    placed: number;
    total: number;
    unplaced: number[];
    paths: Record<number, string>;
    dismissed: number[];
  };
  // The question the admin jumped to from the list of what needs them.
  focus?: number;
  settings: PaperSettings;
}

export type FlagKind = "check" | "decision" | "figure" | "placed" | "problem" | "unreadable";

export interface PaperFlag {
  kind: FlagKind;
  reason: string;
}

const figureNote = /not taken out of the document/;
export const placedNote = /^We (?:added|moved|kept) Figure (\d+) (?:here|to this (?:DI set|solution)|into this solution|on this (?:question|solution|DI set))\b/;

// A question that talks about a chart it does not carry cannot be answered.
const chartWord = "(?:(?:line|bar|pie|column|radar)\\s+(?:graphs?|charts?)|graphs?|charts?|diagrams?|figures?)";
const chartMention = new RegExp(`\\b${chartWord}\\b[^.?!\\n]{0,40}\\b(?:shows?|represents?|depicts?|gives?|given|below|above)\\b|\\b(?:following|given|below|above)\\s+${chartWord}\\b`, "i");

export function lacksItsChart(parsed: StagedQuestion): boolean {
  return parsed.parentPosition === null && (parsed.images ?? []).length === 0 && chartMention.test(parsed.body);
}

const missingChartReason = "This question mentions a chart or figure, but no picture is attached to it. Add the picture, or keep it as it is.";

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
  if (note && !item.pictureChecked) return { kind: "figure", reason: note };
  const placed = parsed.notes.find((text) => placedNote.test(text));
  if (placed && !item.pictureChecked) return { kind: "placed", reason: placed };
  if (!item.pictureChecked && lacksItsChart(parsed)) return { kind: "figure", reason: missingChartReason };
  const differs = openFindings(item, data);
  if (differs.length > 0) return { kind: "check", reason: differs.map((finding) => finding.text).join(" ") };
  return null;
}

// What the automatic check says of every question, against the paper's own
// text. Kept per list of questions, because every flag asks for it.
const checked = new WeakMap<PaperItem[], { findings: Map<number, PaperFinding[]>; missed: string[]; source: string }>();

function paperCheck(data: Pick<PaperData, "items" | "sourceText">) {
  const source = data.sourceText ?? "";
  if (!source.trim()) return null;
  const known = checked.get(data.items);
  if (known?.source === source) return known;
  const result = { findings: checkPaper(source, data.items), missed: missedQuestions(source, data.items), source };
  checked.set(data.items, result);
  return result;
}

export function paperFindings(item: PaperItem, data: Pick<PaperData, "items" | "sourceText">): PaperFinding[] {
  return paperCheck(data)?.findings.get(item.position) ?? [];
}

function openFindings(item: PaperItem, data: PaperData): PaperFinding[] {
  if (item.checked) return [];
  return paperFindings(item, data).filter((finding) => finding.level === "needs" && !(finding.picture && item.pictureChecked));
}

// "45 of 48 match the paper": null when there is no paper to check against.
export function paperCheckSummary(data: PaperData): { differ: number; matched: number; missed: string[]; total: number } | null {
  const check = paperCheck(data);
  if (!check) return null;
  const items = data.items.filter((item) => item.parsed && item.status !== "rejected" && !item.skipped);
  const differ = items.filter((item) => openFindings(item, data).length > 0).length;
  return { differ, matched: items.length - differ, missed: check.missed, total: items.length };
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

export const nameKey = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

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

// The picture number a placement note names, if it is one.
export function placedFigureNumber(reason: string): number | null {
  const match = placedNote.exec(reason);
  return match ? Number(match[1]) : null;
}

// Keeps `figures` (or `solutionFigures`) in step with `images` after an edit
// in the question editor: drops numbers whose extracted path is no longer in
// `images`, keeps unextracted figure numbers (no path in `figurePaths`), and
// adds figure numbers for any picked paper pictures.
export function syncFigures(
  existing: number[],
  images: string[],
  figurePaths: Record<number, string> | undefined,
): number[] {
  if (!figurePaths) return existing;
  const imageSet = new Set(images);
  const numberByPath = new Map<string, number>();
  for (const [raw, path] of Object.entries(figurePaths)) {
    const n = Number(raw);
    if (Number.isInteger(n) && !numberByPath.has(path)) numberByPath.set(path, n);
  }
  const kept = existing.filter((n) => {
    const path = figurePaths[n];
    return path === undefined || imageSet.has(path);
  });
  for (const path of images) {
    if (kept.some((m) => figurePaths[m] === path)) continue;
    const n = numberByPath.get(path);
    if (n !== undefined && !kept.includes(n)) kept.push(n);
  }
  return kept;
}

// Updates a question's image and solution-image lists together with their
// matching figure numbers, dropping stale placement notes and `placedFrom`
// entries for any figure removed from both lists.
export function withSyncedFigures(
  parsed: StagedQuestion,
  images: string[],
  solutionImages: string[],
  figurePaths: Record<number, string> | undefined,
): Pick<StagedQuestion, "figures" | "images" | "notes" | "placedFrom" | "solutionFigures" | "solutionImages"> {
  const figures = syncFigures(parsed.figures, images, figurePaths);
  const solutionFigures = syncFigures(parsed.solutionFigures ?? [], solutionImages, figurePaths);
  const removed = [...parsed.figures, ...(parsed.solutionFigures ?? [])].filter(
    (n) => figurePaths?.[n] !== undefined && !figures.includes(n) && !solutionFigures.includes(n),
  );
  const notes =
    removed.length === 0
      ? parsed.notes
      : parsed.notes.filter((text) => {
          const n = placedFigureNumber(text);
          return n === null || !removed.includes(n);
        });
  let placedFrom = parsed.placedFrom;
  if (placedFrom && removed.length > 0) {
    const next = { ...placedFrom };
    let dropped = false;
    for (const n of removed) {
      if (n in next) {
        delete next[n];
        dropped = true;
      }
    }
    if (dropped) placedFrom = Object.keys(next).length > 0 ? next : undefined;
  }
  return { figures, images, notes, placedFrom, solutionFigures, solutionImages };
}

// Flagged and already-reviewed pending questions in paper order, for Fix
// flagged's strip and Previous/Next navigation.
export function reviewableFixItems(data: PaperData, orgId: number): PaperItem[] {
  const flaggedPositions = new Set(paperFlags(data, orgId).map(({ item }) => item.position));
  return data.items
    .filter(
      (item) =>
        item.status === "pending_review" &&
        (flaggedPositions.has(item.position) || item.skipped === true || item.seen === true || item.decision !== undefined),
    )
    .sort((a, b) => a.position - b.position);
}

// Keys in Fix flagged order: reviewable questions first, then loose figures.
export function fixOrder(data: PaperData, orgId: number): number[] {
  return [...reviewableFixItems(data, orgId).map((item) => item.position), ...looseFigures(data).map(({ n }) => -n)];
}

export function previousFixPosition(data: PaperData, orgId: number, from: number): number | null {
  const order = fixOrder(data, orgId);
  const at = order.indexOf(from);
  return at > 0 ? order[at - 1] : null;
}

const isAllCaps = (name: string) => /[A-Z]/.test(name) && name === name.toUpperCase();

// Groups Fix flagged items by normalised section name across the entire list
// (never splitting on non-consecutive runs or casing/spacing differences),
// keeping first-seen order and one tidy display name per group.
export function groupFixItemsBySection<T extends PaperItem>(
  items: T[],
): Array<{ items: Array<{ index: number; item: T }>; section: string }> {
  const groups: Array<{ items: Array<{ index: number; item: T }>; key: string; section: string }> = [];
  for (const [index, item] of items.entries()) {
    const normalised = normaliseSectionName(item.parsed?.sectionName ?? "").replace(/\s+/g, " ");
    const display = normalised || "No section";
    const key = display.toLowerCase();
    let group = groups.find((candidate) => candidate.key === key);
    if (!group) {
      group = { items: [], key, section: display };
      groups.push(group);
    } else if (isAllCaps(group.section) && !isAllCaps(display)) {
      group.section = display;
    }
    group.items.push({ index, item });
  }
  return groups.map(({ items: groupItems, section }) => ({ items: groupItems, section }));
}

// Unplaced pictures still needing a decision: not dismissed, and not already
// attached to a question's or its solution's images.
export function looseFigures(data: PaperData): Array<{ n: number; path: string }> {
  const figures = data.figures;
  if (!figures) return [];
  const attached = new Set<string>();
  for (const item of data.items) {
    const parsed = item.parsed;
    if (!parsed) continue;
    for (const path of parsed.images ?? []) attached.add(path);
    for (const path of parsed.solutionImages ?? []) attached.add(path);
  }
  return [...figures.unplaced]
    .sort((a, b) => a - b)
    .flatMap((n) => {
      const path = figures.paths[n];
      return path !== undefined && !figures.dismissed.includes(n) && !attached.has(path) ? [{ n, path }] : [];
    });
}

// Attaches picture `n` to the question at `position`, question or solution. A
// picture attached to another question is moved here.
export function placeFigure(data: PaperData, n: number, position: number, inSolution: boolean): PaperData {
  const path = data.figures?.paths[n];
  const target = data.items.find((item) => item.position === position);
  if (path === undefined || !target?.parsed) return data;
  const pathHeldByOtherFigure = (figList: number[]) => figList.some((m) => m !== n && data.figures?.paths[m] === path);
  const items = data.items.map((item) => {
    const parsed = item.parsed;
    if (!parsed) return item;
    let changed = false;
    let figures = parsed.figures;
    let images = parsed.images;
    let solutionFigures = parsed.solutionFigures ?? [];
    let solutionImages = parsed.solutionImages ?? [];

    if (item.position === position) {
      // Moving between a question and its own solution: off the other list,
      // keeping the path if another figure number on that list still uses it.
      if (inSolution && figures.includes(n)) { figures = figures.filter((entry) => entry !== n); changed = true; }
      if (inSolution && images.includes(path) && !pathHeldByOtherFigure(figures)) { images = images.filter((entry) => entry !== path); changed = true; }
      if (!inSolution && solutionFigures.includes(n)) { solutionFigures = solutionFigures.filter((entry) => entry !== n); changed = true; }
      if (!inSolution && solutionImages.includes(path) && !pathHeldByOtherFigure(solutionFigures)) { solutionImages = solutionImages.filter((entry) => entry !== path); changed = true; }
      if (inSolution) {
        if (!solutionFigures.includes(n)) { solutionFigures = [...solutionFigures, n]; changed = true; }
        if (!solutionImages.includes(path)) { solutionImages = [...solutionImages, path]; changed = true; }
      } else {
        if (!figures.includes(n)) { figures = [...figures, n]; changed = true; }
        if (!images.includes(path)) { images = [...images, path]; changed = true; }
      }
    } else {
      if (figures.includes(n)) { figures = figures.filter((entry) => entry !== n); changed = true; }
      if (images.includes(path) && !pathHeldByOtherFigure(figures)) { images = images.filter((entry) => entry !== path); changed = true; }
      if (solutionFigures.includes(n)) { solutionFigures = solutionFigures.filter((entry) => entry !== n); changed = true; }
      if (solutionImages.includes(path) && !pathHeldByOtherFigure(solutionFigures)) { solutionImages = solutionImages.filter((entry) => entry !== path); changed = true; }
    }

    const notes = parsed.notes.filter((text) => placedFigureNumber(text) !== n);
    if (notes.length !== parsed.notes.length) changed = true;
    let placedFrom = parsed.placedFrom;
    let placedFromChanged = false;
    if (placedFrom && n in placedFrom) {
      const next = { ...placedFrom };
      delete next[n];
      placedFrom = Object.keys(next).length > 0 ? next : undefined;
      placedFromChanged = true;
      changed = true;
    }
    if (!changed) return item;
    const nextParsed: StagedQuestion = { ...parsed, figures, images, solutionFigures, solutionImages, notes };
    if (placedFrom !== undefined) nextParsed.placedFrom = placedFrom;
    else if (placedFromChanged) delete nextParsed.placedFrom;
    return { ...item, parsed: nextParsed };
  });
  return { ...data, items };
}

// Moves a placed figure from `from` to `to` and keeps `from` visible as Done in
// the Fix flagged strip when moving that figure leaves `from` with no remaining
// figure/placement notes (without hiding any other unresolved note on `from`).
export function movePlacedFigure(
  data: PaperData,
  n: number,
  from: number,
  to: number,
  inSolution: boolean,
): PaperData {
  const moved = placeFigure(data, n, to, inSolution);
  const source = moved.items.find((entry) => entry.position === from)?.parsed;
  const stillHasNote = Boolean(
    source && source.notes.some((text) => figureNote.test(text) || placedNote.test(text)),
  );
  return stillHasNote ? moved : updateItem(moved, from, { seen: true });
}

export function dismissFigure(data: PaperData, n: number): PaperData {
  const figures = data.figures;
  if (!figures || figures.dismissed.includes(n)) return data;
  return { ...data, figures: { ...figures, dismissed: [...figures.dismissed, n] } };
}

// "Quants, Q4 (4th overall)" -> "4": the short name the index column shows.
export function shortLabel(label: string): string {
  return label.match(/\((\d+)\w{2} overall\)/)?.[1] ?? (/^Question (\d+)/.exec(label)?.[1] ?? "DI");
}

// V2 structure. A top-level item is a standalone question or a set's passage;
// each set is followed by its own questions. `settings.order` holds the admin's
// order of top-level positions; the server applies the same order on save.
const topLevel = (item: PaperItem) => item.parsed?.parentPosition == null;

export function orderedItems(data: PaperData): PaperItem[] {
  const order = data.settings.order ?? [];
  const rank = (item: PaperItem) => {
    const at = order.indexOf(item.position);
    return at < 0 ? order.length + item.position : at;
  };
  const tops = data.items.filter(topLevel).sort((a, b) => rank(a) - rank(b) || a.position - b.position);
  return tops.flatMap((top) => [top, ...data.items.filter((item) => item.parsed?.parentPosition === top.position)]);
}

const sectionOfItem = (item: PaperItem) => nameKey(item.parsed?.sectionName ?? "");

const withOrder = (data: PaperData, order: number[]): PaperData => ({ ...data, settings: { ...data.settings, order } });

// Puts a standalone question or a set where another of its section stands
// (naming a set's own question means the set). Never crosses a section: the
// Section choice is how a question changes section.
export function placeItem(data: PaperData, position: number, onto: number): PaperData {
  const tops = orderedItems(data).filter(topLevel);
  const target = data.items.find((item) => item.position === onto)?.parsed?.parentPosition ?? onto;
  const from = tops.find((item) => item.position === position);
  const to = tops.find((item) => item.position === target);
  if (!from || !to || from === to || sectionOfItem(from) !== sectionOfItem(to)) return data;
  const ids = tops.map((item) => item.position);
  return withOrder(data, moveTo(ids, position, ids.indexOf(target) + (ids.indexOf(position) < ids.indexOf(target) ? 1 : 0)));
}

// One place up or down within the section. Returns `data` itself at either end.
export function moveItem(data: PaperData, position: number, direction: -1 | 1): PaperData {
  const tops = orderedItems(data).filter(topLevel);
  const item = tops.find((entry) => entry.position === position);
  if (!item) return data;
  const peers = tops.filter((entry) => sectionOfItem(entry) === sectionOfItem(item));
  const neighbour = peers[peers.indexOf(item) + direction];
  return neighbour ? placeItem(data, position, neighbour.position) : data;
}

// The questions a mock is built from, in order: the admin's order first, then the
// paper's. A sub-question counts as its own only when its set is not in this paper.
export function topQuestionIds(links: { id: number; parent_id: number | null }[], positionOf: Map<number, number>, savedOrder: unknown): number[] {
  const order = Array.isArray(savedOrder) ? savedOrder : [];
  const at = (id: number) => positionOf.get(id) ?? 0;
  const rank = (id: number) => {
    const index = order.indexOf(at(id));
    return index < 0 ? order.length : index;
  };
  return links
    .filter((link) => link.parent_id === null || !positionOf.has(Number(link.parent_id)))
    .map((link) => Number(link.id))
    .sort((a, b) => rank(a) - rank(b) || at(a) - at(b));
}

// Changes a question's (or a whole set's) section and puts it at the end of that
// section, or at the end of the paper when the section is empty, so a section
// never splits in two.
export function moveToSection(data: PaperData, position: number, sectionName: string): PaperData {
  const items = data.items.map((item) => {
    const parsed = item.parsed;
    if (!parsed || (item.position !== position && parsed.parentPosition !== position)) return item;
    return { ...item, parsed: { ...parsed, sectionName }, seen: item.position === position ? true : item.seen };
  });
  const tops = orderedItems(data).filter(topLevel);
  const moved = tops.find((item) => item.position === position);
  if (!moved || sectionOfItem(moved) === nameKey(sectionName)) return { ...data, items };
  const rest = tops.filter((item) => item !== moved);
  const last = rest.map(sectionOfItem).lastIndexOf(nameKey(sectionName));
  const ids = rest.map((item) => item.position);
  ids.splice(last < 0 ? ids.length : last + 1, 0, position);
  return withOrder({ ...data, items }, ids);
}

// Each item's label for where it stands now, in the words of its original label.
export function currentLabels(data: PaperData): Map<number, string> {
  const items = orderedItems(data);
  const labels = labelPaperItems(
    items.map(({ parsed }) => ({ parsed: parsed && { sectionName: parsed.sectionName.trim().replace(/\s+/g, " "), type: parsed.type } })),
  );
  return new Map(items.map((item, index) => [item.position, labels[index]]));
}

// "Quants, Q4 (9th overall)" or "Question 4" -> 4; a set has no number.
export function sectionNumber(label: string): number | null {
  const match = /(?:, Q(\d+) \(\d+\w{2} overall\)|^Question (\d+))$/.exec(label);
  return match ? Number(match[1] ?? match[2]) : null;
}

// Said beside a question whose number is no longer the paper's own.
export function paperNumberNote(item: PaperItem, current: string): string | null {
  const paper = sectionNumber(item.label);
  const now = sectionNumber(current);
  return paper === null || now === null || paper === now ? null : `Q${paper} in the paper`;
}

// The set a question may join: the set read just before it in the paper, with
// nothing but that set's own questions in between. Matches the server's rule.
export function joinableSet(data: PaperData, item: PaperItem): number | null {
  if (!item.parsed || item.parsed.type === "di_stimulus" || item.parsed.parentPosition !== null) return null;
  const before = data.items.filter((entry) => entry.position < item.position).sort((a, b) => b.position - a.position);
  for (const entry of before) {
    if (entry.parsed?.type === "di_stimulus") return entry.position;
    if (entry.parsed?.parentPosition == null) return null;
  }
  return null;
}

export function setParent(data: PaperData, position: number, parent: number | null): PaperData {
  const item = data.items.find((entry) => entry.position === position);
  if (!item?.parsed) return data;
  const set = parent === null ? undefined : data.items.find((entry) => entry.position === parent)?.parsed;
  // Keep a custom order whole: a question leaving its set follows that set.
  const former = item.parsed.parentPosition;
  const order = data.settings.order?.filter((entry) => entry !== position);
  if (order && parent === null && former !== null) order.splice(order.indexOf(former) + 1, 0, position);
  const next = order ? { ...data, settings: { ...data.settings, order } } : data;
  return updateItem(next, position, {
    parsed: { ...item.parsed, parentPosition: parent, sectionName: set?.sectionName ?? item.parsed.sectionName },
    seen: true,
  });
}
