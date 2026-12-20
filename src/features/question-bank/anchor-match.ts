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
  const labelled = new Set(
    items.flatMap((item) =>
      item.parsed ? [...item.parsed.figures, ...(item.parsed.solutionFigures ?? [])] : [],
    ),
  );

  for (const anchor of anchors) {
    if (anchor.number === null) continue;
    if (labelled.has(anchor.n)) continue;
    if (!Number.isInteger(anchor.number) || anchor.number < 1) continue;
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
    if (!target) continue;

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
    (anchor.part === "solution" ? owner.solutionFigures : owner.figures).push(anchor.n);
    owner.notes.push(
      `Figure ${anchor.n} was placed here by its position in the paper${anchor.part === "solution" ? ", in the solution" : ""}. Check it belongs.`,
    );
    labelled.add(anchor.n);
  }
}
