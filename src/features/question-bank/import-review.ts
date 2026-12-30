// Between a staged import row and the question editor.
//
// Pure, so the review screen and the staging action agree on what a staged
// question means, and so both are testable.

import type { StagedQuestion } from "./import-spec";
import type { QuestionFormValues } from "./question-form";
import { maxImages, validateQuestion } from "./question-input";

export interface SectionRef {
  id: number;
  name: string;
}

// A model writes "Quant" where the list says "QA" often enough that only an
// exact, case-insensitive match is trusted. Anything else is left for the admin
// to choose, rather than filed under a guess the analytics would then repeat.
export function matchSection(name: string, sections: SectionRef[]): number | null {
  const wanted = name.trim().replace(/\s+/g, " ").toLowerCase();
  if (!wanted) return null;
  return sections.find((section) => section.name.toLowerCase() === wanted)?.id ?? null;
}

// The document rarely states marks for every question. An admin gives one value
// for the batch, applied only where the question has none.
export function parseDefaultMarks(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.trim() === "") return "";
  const text = raw.trim();
  return /^\d{1,3}(\.\d{1,2})?$/.test(text) && Number(text) > 0 && Number(text) <= 100 ? text : null;
}

// Turning `[[figure:3]]` into the image the Word upload put in the bucket.
//
// The parser records the numbers a question's text referred to; this is where
// they become paths, because only the upload knows what it stored. A number with
// no image behind it -- an EMF drawing, a native Word chart, or a number the
// model invented -- becomes a note rather than a silence, so the admin is told
// to paste that one in rather than discovering later that a question is missing
// its chart.
//
// Capped at `maxImages`, which is what the question itself allows: a passage
// quoting eleven figures is staged with ten and told so.
export function attachFigures(staged: StagedQuestion, figurePaths: Record<number, string>): StagedQuestion {
  const solutionFigures = staged.solutionFigures ?? [];
  if (staged.figures.length === 0 && solutionFigures.length === 0) return staged;

  function resolve(numbers: number[]): { images: string[]; missing: number[] } {
    const images: string[] = [];
    const missing: number[] = [];
    for (const n of numbers) {
      const path = figurePaths[n];
      if (!path) missing.push(n);
      else if (!images.includes(path)) images.push(path);
    }
    return { images, missing };
  }

  const question = resolve(staged.figures);
  const solution = resolve(solutionFigures);
  const notes = [...staged.notes];

  const images = staged.figures.length > 0 ? question.images.slice(0, maxImages) : staged.images;
  if (question.images.length > images.length) {
    notes.push(`This question named ${question.images.length} figures and a question carries at most ${maxImages}. The rest were left out.`);
  }
  if (question.missing.length > 0) {
    notes.push(
      `${question.missing.length === 1 ? `Figure ${question.missing[0]} was` : `Figures ${question.missing.join(", ")} were`} not taken out of the document. Paste ${question.missing.length === 1 ? "it" : "them"} in before approving.`,
    );
  }

  const solutionImages = solutionFigures.length > 0 ? solution.images.slice(0, maxImages) : staged.solutionImages ?? [];
  if (solution.images.length > solutionImages.length) {
    notes.push(`The solution named ${solution.images.length} figures and a question carries at most ${maxImages}. The rest were left out.`);
  }
  if (solution.missing.length > 0) {
    notes.push(
      `${solution.missing.length === 1 ? `Figure ${solution.missing[0]} shown in the solution was` : `Figures ${solution.missing.join(", ")} shown in the solution were`} not taken out of the document. Paste ${solution.missing.length === 1 ? "it" : "them"} in before approving.`,
    );
  }

  return { ...staged, images, notes, solutionImages };
}

// Which of the uploaded pictures any question actually referred to, so a
// picture no marker named can be shown rather than dropped without a word.
// Counts the pictures the import was given (`figurePaths`), not every figure
// the document held: a picture that could not be taken out is already noted on
// the upload, and one that was never referenced by a marker would otherwise be
// invisible here.
export function figurePlacement(
  items: Array<{ parsed: { figures: number[]; solutionFigures?: number[] } | null }>,
  figurePaths: Record<number, string>,
): { placed: number; total: number; unplaced: number[] } {
  const referenced = new Set<number>();
  for (const item of items) {
    if (!item.parsed) continue;
    for (const n of item.parsed.figures) referenced.add(n);
    for (const n of item.parsed.solutionFigures ?? []) referenced.add(n);
  }
  const numbers = Object.keys(figurePaths)
    .map(Number)
    .sort((a, b) => a - b);
  const unplaced = numbers.filter((n) => !referenced.has(n));
  return { placed: numbers.length - unplaced.length, total: numbers.length, unplaced };
}

// A picture the model's answer left unlabelled, placed by where it sits in the
// paper's own text: it goes to the question (or solution) whose text comes last
// before it. The chat is told to keep every [[figure:N]] label, and on a long
// paper it still drops some, so the paper's order decides instead of the chat.
// Each placement carries a note, because "last text before it" can be wrong
// for a picture printed above its question. Anything less certain stays on
// the "not placed" list for the admin.
// ponytail: matches on the first 40 letters and digits of each text; a question
// the chat reworded at its start is not found and gets nothing.
export function placeUnlabelledFigures(
  items: Array<{ parsed: StagedQuestion | null }>,
  paperText: string,
  figureNumbers: number[],
): void {
  const labelled = new Set(items.flatMap((item) => [...(item.parsed?.figures ?? []), ...(item.parsed?.solutionFigures ?? [])]));
  const missing = figureNumbers.filter((n) => !labelled.has(n));
  if (missing.length === 0 || !paperText) return;

  // The paper reduced to lowercase letters and digits, markers kept as one
  // character each so their place survives.
  let flat = "";
  const markerAt = new Map<number, number>();
  const marker = /\[\[figure:(\d+)\]\]/gy;
  for (let index = 0; index < paperText.length; index += 1) {
    marker.lastIndex = index;
    const hit = marker.exec(paperText);
    if (hit) {
      markerAt.set(Number(hit[1]), flat.length);
      index = marker.lastIndex - 1;
      continue;
    }
    const char = paperText[index].toLowerCase();
    if (/[a-z0-9]/.test(char)) flat += char;
  }
  const squash = (text: string) => text.toLowerCase().replace(/\[\[[^\]]*\]\]/g, "").replace(/[^a-z0-9]/g, "").slice(0, 40);

  // Questions and solutions each appear in paper order, so each is searched for
  // after the one before it.
  const anchors: Array<{ at: number; index: number; item: StagedQuestion; next: number; solution: boolean }> = [];
  for (const solution of [false, true]) {
    let from = 0;
    const found: typeof anchors = [];
    items.forEach((item, index) => {
      if (!item.parsed) return;
      const key = squash(solution ? item.parsed.solution : item.parsed.body);
      if (key.length < 12) return;
      const at = flat.indexOf(key, from);
      if (at < 0) return;
      found.push({ at, index, item: item.parsed, next: -1, solution });
      from = at + key.length;
    });
    // Only a picture between two neighbouring questions (or solutions) is
    // placed: a picture after the last one found, or across a gap, is in a
    // stretch the answer did not cover (a solution that is only a picture), and
    // guessing there attaches it to the wrong question.
    found.forEach((anchor, k) => {
      if (found[k + 1]?.index === anchor.index + 1) anchor.next = found[k + 1].at;
    });
    anchors.push(...found);
  }
  anchors.sort((a, b) => a.at - b.at);

  for (const n of missing) {
    const at = markerAt.get(n);
    if (at === undefined) continue;
    const owner = anchors.filter((anchor) => anchor.at <= at).pop();
    if (!owner || at >= owner.next) continue;
    (owner.solution ? owner.item.solutionFigures : owner.item.figures).push(n);
    const target = owner.solution
      ? "to this solution"
      : owner.item.type === "di_stimulus"
        ? "to this DI set"
        : "here";
    owner.item.notes.push(`We added Figure ${n} ${target} based on where it sits in the paper. Check it belongs; if not, use Move.`);
  }
}

export function applyDefaultMarks(staged: StagedQuestion, defaultMarks: string): StagedQuestion {
  if (staged.type === "di_stimulus" || staged.marks !== "" || defaultMarks === "") return staged;
  return { ...staged, marks: defaultMarks };
}

export function stagedToFormValues(staged: StagedQuestion, sectionId: number | null): QuestionFormValues {
  return {
    accepted: staged.accepted.join("\n"),
    body: staged.body,
    correctOptions: staged.correctOptions,
    difficulty: staged.difficulty,
    // `?? []` because a row staged before the Word upload existed has no
    // `images` key in its JSON at all, and those rows are still reviewable.
    images: staged.images ?? [],
    marks: staged.marks,
    options: staged.options,
    sectionId: sectionId ? String(sectionId) : "",
    solution: staged.solution,
    solutionImages: staged.solutionImages ?? [],
    tolerance: staged.tolerance,
    topic: staged.topic,
    wordLimit: "",
  };
}

// The problems stored on the staged row: what the admin must fix before this
// question can be approved, measured by the same validator approval uses.
// A missing figure is noted, never a problem -- it does not stop approval -- but
// the images that were attached are passed in, so a question carrying a path the
// validator would refuse is caught here rather than at approval.
// A sub-question takes its set's section at approval, so its own is never a
// problem.
export function reviewProblems(staged: StagedQuestion, sectionId: number | null, orgId: number): string[] {
  const { problems } = validateQuestion(
    {
      accepted: staged.accepted,
      body: staged.body,
      correctOptions: staged.correctOptions,
      difficulty: staged.difficulty,
      images: staged.images ?? [],
      marks: staged.marks,
      options: staged.options,
      parentId: null,
      sectionId: staged.parentPosition === null ? sectionId : sectionId ?? 1,
      solution: staged.solution,
      solutionImages: staged.solutionImages ?? [],
      tolerance: staged.tolerance,
      topic: staged.topic,
      type: staged.type,
    },
    orgId,
  );
  return problems;
}
