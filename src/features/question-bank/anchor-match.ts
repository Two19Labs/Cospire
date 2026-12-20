import type { FigureAnchor } from "./figure-anchors-types";
import { normaliseSectionName, type StagedQuestion } from "./import-spec";

function sectionKey(name: string): string {
  return normaliseSectionName(name).replace(/\s+/g, " ").toLowerCase();
}

// Places each anchored picture on the staged question the paper's own numbering
// points at. Mutates the items it is given, the same way `placeUnlabelledFigures`
// in import-review.ts does.
export function attachByAnchor(items: Array<{ parsed: StagedQuestion | null }>, anchors: FigureAnchor[]): void {
  const numbered = items.flatMap((item, index) => {
    if (!item.parsed || item.parsed.type === "di_stimulus") return [];
    return [{ index, question: item.parsed, section: sectionKey(item.parsed.sectionName) }];
  });
  if (numbered.length === 0) return;
  const sections = new Set(numbered.map((entry) => entry.section));
  // In the answer's order, for anchors that name a section by position ("#2").
  const ordered = [...sections];
  // Where the AI reply put each picture. Layout agrees: kept quietly. Layout
  // disagrees: moved, both named. Layout silent: kept, flagged.
  const aiPlaced = new Map<number, StagedQuestion>();
  for (const item of items) {
    if (!item.parsed) continue;
    for (const n of [...item.parsed.figures, ...(item.parsed.solutionFigures ?? [])]) aiPlaced.set(n, item.parsed);
  }
  const seen = new Set<number>();

  for (const anchor of anchors) {
    if (seen.has(anchor.n)) continue;
    seen.add(anchor.n);
    const ai = aiPlaced.get(anchor.n);
    const owner = anchorOwner(items, anchor, numbered, sections, ordered);
    if (!owner) {
      ai?.notes.push(
        `Figure ${anchor.n} was placed here by the AI reply; its position in the paper could not confirm it. Check it belongs.`,
      );
      continue;
    }
    if (ai === owner) continue;
    if (ai) {
      ai.figures = ai.figures.filter((n) => n !== anchor.n);
      if (ai.solutionFigures) ai.solutionFigures = ai.solutionFigures.filter((n) => n !== anchor.n);
    }
    (anchor.part === "solution" ? owner.solutionFigures : owner.figures).push(anchor.n);
    const where = anchor.part === "solution" ? ", in the solution" : "";
    owner.notes.push(
      ai
        ? `Figure ${anchor.n} was placed here by its position in the paper${where}; the AI reply put it on ${describe(ai)}. Check it belongs.`
        : `Figure ${anchor.n} was placed here by its position in the paper${where}. Check it belongs.`,
    );
  }
}

function describe(q: StagedQuestion): string {
  const text = q.body.replace(/\s+/g, " ").trim();
  return `"${text.length > 60 ? `${text.slice(0, 60)}…` : text}"`;
}

function anchorOwner(
  items: Array<{ parsed: StagedQuestion | null }>,
  anchor: FigureAnchor,
  numbered: Array<{ index: number; question: StagedQuestion; section: string }>,
  sections: Set<string>,
  ordered: string[],
): StagedQuestion | null {
  {
    if (anchor.number === null) return null;
    if (!Number.isInteger(anchor.number) || anchor.number < 1) return null;
    const k = anchor.number;

    let target: (typeof numbered)[number] | undefined;
    const position = anchor.section === null ? null : /^#(\d+)$/.exec(anchor.section);
    if (position) {
      const wanted = ordered[Number(position[1]) - 1];
      const inSection = numbered.filter((entry) => entry.section === wanted);
      target = inSection[k - 1];
    } else if (anchor.section !== null) {
      const wanted = sectionKey(anchor.section);
      const inSection = numbered.filter((entry) => entry.section === wanted);
      if (inSection.length > 0) {
        // ponytail: a paper numbering straight through (Q21-50 in one section) with k
        // inside the section count reads as per-section; decide by the paper's first
        // number in the section if that ever shows up.
        target = k <= inSection.length ? inSection[k - 1] : numbered[k - 1];
      } else if (sections.size <= 1) {
        target = numbered[k - 1];
      }
    } else if (sections.size <= 1) {
      target = numbered[k - 1];
    }
    if (!target) return null;

    const question = target.question;
    let owner = question;
    if (anchor.set && question.parentPosition != null) {
      const parent = items[question.parentPosition]?.parsed;
      if (parent?.type === "di_stimulus") owner = parent;
    } else if (anchor.part === "question") {
      // A chart printed after the last question before a new DI set, with no
      // "Directions" line of its own, is that set's: papers put the set's chart
      // first and its questions after it.
      const next = items[target.index + 1]?.parsed;
      const nextSet = next?.type === "di_stimulus" ? next : null;
      if (nextSet && nextSet.figures.length === 0) owner = nextSet;
    }
    return owner;
  }
}
