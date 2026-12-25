import type { Span } from "./paper-locate";
import { linesOf, type PdfPageLayout } from "./pdf-text";

// Where every line of an open PDF is printed, so a question found in its text
// can be cut out of the page as it looks on paper. PDF coordinates: y runs
// upwards from the foot of the page.

export interface PrintedLine {
  bottom: number;
  page: number;
  // `[[figure:N]]` for a picture.
  text: string;
  top: number;
}

// A piece of one page. Null is the page's own edge.
export interface Region {
  bottom: number | null;
  page: number;
  top: number | null;
}

// A tall picture printed on the same line as its number ("1." at its foot)
// stands with its bottom on that line. One in a paragraph of its own above the
// next line leaves that line's whole height free.
const sameLine = 0.6;

export function printedLines(pages: PdfPageLayout[]): PrintedLine[] {
  const out: PrintedLine[] = [];
  let figures = 0;
  pages.forEach((page, index) => {
    const pending = [...page.images].sort((a, b) => b.top - a.top || a.left - b.left);
    let above: { line: PrintedLine; y: number } | null = null;
    const place = (): PrintedLine => {
      const image = pending.shift()!;
      figures += 1;
      // Level with the line just read: that line reaches up as far as it does.
      if (above && image.bottom <= above.y) above.line.top = Math.max(above.line.top, image.top);
      return { bottom: image.bottom, page: index + 1, text: `[[figure:${figures}]]`, top: image.top };
    };
    for (const line of linesOf(page.items)) {
      const size = line.size || 11;
      const printed: PrintedLine = { bottom: line.y - size * 0.3, page: index + 1, text: line.text, top: line.y + size };
      const beside: PrintedLine[] = [];
      while (pending.length > 0 && pending[0]!.bottom > line.y) {
        const image = place();
        if (image.bottom - line.y < size * sameLine) beside.push(image);
        else out.push(image);
      }
      for (const image of beside) printed.top = Math.max(printed.top, image.top);
      out.push(printed, ...beside);
      above = { line: printed, y: line.y };
    }
    while (pending.length > 0) out.push(place());
  });
  return out;
}

export function regionsOf(lines: PrintedLine[], span: Span): Region[] {
  const regions: Region[] = [];
  let at = span.from;
  while (at < span.to) {
    const page = lines[at]!.page;
    let end = at;
    while (end < span.to && lines[end]!.page === page) end += 1;
    const part = lines.slice(at, end);
    const next = end < lines.length && lines[end]!.page === page ? lines[end]! : null;
    const last = Math.min(...part.map((line) => line.bottom));
    const top = at === span.from ? Math.max(...part.map((line) => line.top)) : null;
    // Up to the next piece, so a drawn table with no words of its own is kept.
    // In columns the next piece is not below, and the last line is the end.
    const below = next !== null && next.top <= part.at(-1)!.top;
    regions.push({ bottom: next ? (below ? Math.min(next.top, last) : last) : null, page, top });
    at = end;
  }
  return regions;
}
