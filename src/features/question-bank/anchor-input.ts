// Reading the picture anchors the browser sends when staging a paper.
//
// A Server Action is a public endpoint, so this trusts nothing in the form:
// the payload must parse as a JSON array of at most 500 entries, and each entry
// is kept only when every field has the shape `FigureAnchor` declares. Anything
// else is dropped rather than rejected wholesale, so one bad entry costs only
// that anchor.

import type { FigureAnchor } from "./figure-anchors-types";

const maxAnchors = 500;
const maxNumber = 999;
const maxSectionLength = 100;

function isNumberInRange(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= maxNumber;
}

export function readFigureAnchors(raw: unknown): FigureAnchor[] {
  if (typeof raw !== "string") return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed) || parsed.length > maxAnchors) return [];

  const anchors: FigureAnchor[] = [];
  for (const entry of parsed) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) continue;
    const value = entry as Record<string, unknown>;

    if (!isNumberInRange(value.n)) continue;
    if (value.section !== null && !(typeof value.section === "string" && value.section.length <= maxSectionLength)) {
      continue;
    }
    if (value.number !== null && !isNumberInRange(value.number)) continue;
    if (value.part !== "question" && value.part !== "solution") continue;
    if (typeof value.set !== "boolean") continue;

    anchors.push({
      n: value.n,
      section: value.section,
      number: value.number,
      part: value.part,
      set: value.set,
    });
  }
  return anchors;
}
