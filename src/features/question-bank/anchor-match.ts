import type { FigureAnchor } from "./figure-anchors-types";
import type { StagedQuestion } from "./import-spec";

// STUB: replaced by the matching worker. Mutates the items it is given, the
// same way `placeUnlabelledFigures` in import-review.ts does.
export function attachByAnchor(items: Array<{ parsed: StagedQuestion | null }>, anchors: FigureAnchor[]): void {
  void items;
  void anchors;
}
