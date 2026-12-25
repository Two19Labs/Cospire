import type { FigureAnchor } from "./figure-anchors-types";
import { normaliseSectionName, type StagedQuestion } from "./import-spec";

function sectionKey(name: string): string {
  return normaliseSectionName(name).replace(/\s+/g, " ").toLowerCase();
}

// Names every item by section plus question number within the section, or by
// DI set number, computed from the items' order.
export function questionPositionLabels(
  items: ReadonlyArray<{ parsed: StagedQuestion | null; position?: number }>,
): Map<StagedQuestion, string> {
  const setNumbers = new Map<number, number>();
  let setCount = 0;
  items.forEach((item, index) => {
    if (item.parsed?.type === "di_stimulus") {
      setCount += 1;
      setNumbers.set(item.position ?? index, setCount);
    }
  });

  const labels = new Map<StagedQuestion, string>();
  const perSection = new Map<string, number>();
  let overall = 0;
  items.forEach((item, index) => {
    const question = item.parsed;
    if (!question) return;
    if (question.type === "di_stimulus") {
      const setNumber = setNumbers.get(item.position ?? index) ?? 1;
      labels.set(question, `DI set ${setNumber}`);
      return;
    }
    overall += 1;
    const section = normaliseSectionName(question.sectionName).replace(/\s+/g, " ");
    const key = sectionKey(section);
    const number = key ? (perSection.get(key) ?? 0) + 1 : overall;
    if (key) perSection.set(key, number);
    const base = section ? `${section} Q${number}` : `Q${number}`;
    const parentSet = question.parentPosition === null ? undefined : setNumbers.get(question.parentPosition);
    labels.set(question, parentSet !== undefined ? `${base} (DI set ${parentSet})` : base);
  });
  return labels;
}

// Places each anchored picture on the staged question the paper's own numbering
// points at. Mutates the items it is given, the same way `placeUnlabelledFigures`
// in import-review.ts does.
export function attachByAnchor(
  items: Array<{ parsed: StagedQuestion | null; position?: number }>,
  anchors: FigureAnchor[],
): void {
  const numbered = items.flatMap((item, index) => {
    if (!item.parsed || item.parsed.type === "di_stimulus") return [];
    return [{ index, question: item.parsed, section: sectionKey(item.parsed.sectionName) }];
  });
  if (numbered.length === 0) return;
  const sections = new Set(numbered.map((entry) => entry.section));
  // In the answer's order, for anchors that name a section by position ("#2").
  const ordered = [...sections];
  const labels = questionPositionLabels(items);
  // Where the AI reply put each picture. Layout agrees: kept quietly. Layout
  // disagrees: moved, both named. Layout silent: kept, flagged.
  const aiPlaced = new Map<number, { inSolution: boolean; position: number; question: StagedQuestion }>();
  items.forEach((item, index) => {
    if (!item.parsed) return;
    const position = item.position ?? index;
    for (const n of item.parsed.figures) aiPlaced.set(n, { inSolution: false, position, question: item.parsed });
    for (const n of item.parsed.solutionFigures ?? []) aiPlaced.set(n, { inSolution: true, position, question: item.parsed });
  });
  const seen = new Set<number>();

  for (const anchor of anchors) {
    if (seen.has(anchor.n)) continue;
    seen.add(anchor.n);
    const ai = aiPlaced.get(anchor.n);
    const owner = anchorOwner(items, anchor, numbered, sections, ordered);
    if (!owner) {
      if (ai) {
        const spot = ai.inSolution
          ? "on this solution"
          : ai.question.type === "di_stimulus"
            ? "on this DI set"
            : "on this question";
        ai.question.notes.push(
          `We kept Figure ${anchor.n} ${spot}. The AI attached it here, but we could not find its spot in the paper. Check it belongs; if not, use Move.`,
        );
      }
      continue;
    }
    if (ai?.question === owner) continue;
    if (ai) {
      ai.question.figures = ai.question.figures.filter((n) => n !== anchor.n);
      if (ai.question.solutionFigures) ai.question.solutionFigures = ai.question.solutionFigures.filter((n) => n !== anchor.n);
    }
    (anchor.part === "solution" ? owner.solutionFigures : owner.figures).push(anchor.n);
    if (ai) {
      owner.placedFrom = {
        ...owner.placedFrom,
        [anchor.n]: { position: ai.position, ...(ai.inSolution ? { inSolution: true } : {}) },
      };
      const aiName = labels.get(ai.question) ?? "another question";
      const aiWhere = ai.inSolution ? `the solution of ${aiName}` : aiName;
      const target =
        anchor.part === "solution"
          ? { lead: "into this solution", place: "with this solution" }
          : owner.type === "di_stimulus"
            ? { lead: "to this DI set", place: "with this set" }
            : { lead: "here", place: "with this question" };
      owner.notes.push(
        `We moved Figure ${anchor.n} ${target.lead}. The AI had attached it to ${aiWhere}, but in the paper it sits ${target.place}. If that's wrong, use Move.`,
      );
    } else {
      const target =
        anchor.part === "solution"
          ? "to this solution"
          : owner.type === "di_stimulus"
            ? "to this DI set"
            : "here";
      owner.notes.push(
        `We added Figure ${anchor.n} ${target} based on where it sits in the paper. Check it belongs; if not, use Move.`,
      );
    }
  }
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
    } else if (anchor.part === "question" && !anchor.set) {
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
