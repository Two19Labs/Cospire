import { drawnPictures, minFigurePoints } from "./pdf";
import { loadPdfJs } from "./pdf-browser";
import type { PdfPageLayout, PdfPlacedImage, PdfTextItem } from "./pdf-text";
import { printedLines, type PrintedLine, type Region } from "./printed-lines";

// The paper's PDF, open in the admin's browser: its lines with their place on
// the page, and any part of a page as a picture. Browser only.

export interface OriginalDocument {
  close: () => void;
  // A part of a page as an image URL, with the blank margins trimmed off.
  // Null when that part is blank.
  crop: (region: Region) => Promise<string | null>;
  lines: PrintedLine[];
  pages: number;
}

const renderWidth = 1500;
const keptPages = 3;

export async function openOriginal(file: Blob): Promise<OriginalDocument> {
  const pdfjs = await loadPdfJs();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 });
  const document_ = await task.promise.catch(async (cause: unknown) => {
    await task.destroy();
    throw cause;
  });

  const layouts: PdfPageLayout[] = [];
  for (let n = 1; n <= document_.numPages; n += 1) {
    const page = await document_.getPage(n);
    const [content, operators] = await Promise.all([page.getTextContent(), page.getOperatorList()]);
    const items: PdfTextItem[] = content.items.flatMap((item) =>
      "str" in item
        ? [{ eol: item.hasEOL, size: Math.hypot(item.transform[2] ?? 0, item.transform[3] ?? 0), str: item.str, y: item.transform[5] ?? 0 }]
        : [],
    );
    const images: PdfPlacedImage[] = [];
    for (const { i, placed } of drawnPictures(operators, pdfjs.OPS)) {
      if (placed.width < minFigurePoints || placed.height < minFigurePoints) continue;
      images.push({ bottom: placed.bottom, key: `${n}:${i}`, left: placed.left, top: placed.top });
    }
    layouts.push({ images, items });
    page.cleanup();
  }

  const rendered = new Map<number, Promise<{ canvas: HTMLCanvasElement; left: number; right: number; toRow: (y: number) => number }>>();
  function render(n: number) {
    const known = rendered.get(n);
    if (known) return known;
    const drawing = (async () => {
      const page = await document_.getPage(n);
      const viewport = page.getViewport({ scale: renderWidth / page.getViewport({ scale: 1 }).width });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport }).promise;
      // Every piece of a page keeps the page's own margins, so they all show at
      // one size.
      const ink = inkBox(canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
      return { canvas, left: ink?.left ?? 0, right: ink?.right ?? canvas.width - 1, toRow: (y: number) => viewport.convertToViewportPoint(0, y)[1]! };
    })();
    rendered.set(n, drawing);
    // A failed page may be tried again.
    drawing.catch(() => rendered.delete(n));
    for (const old of rendered.keys()) {
      if (rendered.size <= keptPages) break;
      rendered.delete(old);
    }
    return drawing;
  }

  async function cut(region: Region): Promise<string | null> {
    const { canvas, left, right, toRow } = await render(region.page);
    const top = region.top === null ? 0 : Math.max(0, Math.floor(toRow(region.top)));
    const bottom = region.bottom === null ? canvas.height : Math.min(canvas.height, Math.ceil(toRow(region.bottom)));
    if (bottom - top < 2) return null;
    const pixels = canvas.getContext("2d")!.getImageData(0, top, canvas.width, bottom - top);
    const box = inkBox(pixels.data, pixels.width, pixels.height);
    if (!box) return null;
    const pad = 12;
    const piece = document.createElement("canvas");
    piece.width = right - left + 1 + pad * 2;
    piece.height = box.bottom - box.top + 1 + pad * 2;
    const context = piece.getContext("2d")!;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, piece.width, piece.height);
    context.putImageData(pixels, pad - left, pad - box.top, left, box.top, right - left + 1, box.bottom - box.top + 1);
    const blob = await new Promise<Blob | null>((resolve) => piece.toBlob(resolve, "image/png"));
    return blob ? URL.createObjectURL(blob) : null;
  }

  const crops = new Map<string, Promise<string | null>>();
  return {
    close: () => {
      for (const crop of crops.values()) void crop.then((url) => url && URL.revokeObjectURL(url), () => undefined);
      crops.clear();
      rendered.clear();
      void task.destroy();
    },
    crop: (region) => {
      const key = `${region.page}:${region.top}:${region.bottom}`;
      const known = crops.get(key);
      if (known) return known;
      const crop = cut(region);
      crops.set(key, crop);
      crop.catch(() => crops.delete(key));
      return crop;
    },
    lines: printedLines(layouts),
    pages: document_.numPages,
  };
}

// The smallest box holding everything that is not nearly white.
export function inkBox(data: Uint8ClampedArray, width: number, height: number) {
  let [left, right, top, bottom] = [width, -1, -1, -1];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const at = (y * width + x) * 4;
      if (data[at]! > 240 && data[at + 1]! > 240 && data[at + 2]! > 240) continue;
      if (top < 0) top = y;
      bottom = y;
      if (x < left) left = x;
      if (x > right) right = x;
    }
  }
  return right < 0 ? null : { bottom, left, right, top };
}
