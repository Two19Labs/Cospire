import type { FigureAnchor } from "./figure-anchors-types";
import type { PdfPageLayout } from "./pdf-text";

// STUB: replaced by the anchoring worker. `figureKeys[N - 1]` is the key of
// figure N, exactly as `layoutPdfText` returns it.
export function anchorFigures(pages: PdfPageLayout[], figureKeys: string[]): FigureAnchor[] {
  void pages;
  void figureKeys;
  return [];
}
