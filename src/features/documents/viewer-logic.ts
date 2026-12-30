// The parts of the protected viewer that need no browser, so they can be tested:
// which pages to draw and drop, and fetching one part of the file with a link
// that may have run out.

export const noAccessMessage = "You no longer have access";

// The server sends the document's id and size behind the signed URL, after a
// `#`. A fragment never leaves the browser, so storage does not see it, and every
// screen that hands the viewer a `fileUrl` keeps working unchanged.
export function withFileFacts(signedUrl: string, id: number, size: number): string {
  return `${signedUrl}#id=${id}&size=${size}`;
}

export function readFileFacts(fileUrl: string): { id: number; size: number; url: string } {
  const [url, fragment] = fileUrl.split("#");
  const facts = new URLSearchParams(fragment);
  return { id: Number(facts.get("id")), size: Number(facts.get("size")), url };
}

export interface PageBox {
  height: number;
  top: number;
}

// Draw what is within one screen of the view, nearest first; let go of what is
// more than two screens away. The gap between the two stops a page being drawn
// and dropped over and over at the edge.
export function pagesToDraw(boxes: PageBox[], scrollTop: number, viewHeight: number): { draw: number[]; keep: Set<number> } {
  const distance = ({ height, top }: PageBox) => Math.max(0, top - (scrollTop + viewHeight), scrollTop - (top + height));
  const draw: number[] = [];
  const keep = new Set<number>();
  boxes.forEach((box, index) => {
    const away = distance(box);
    if (away <= viewHeight) draw.push(index);
    if (away <= viewHeight * 2) keep.add(index);
  });
  draw.sort((a, b) => distance(boxes[a]) - distance(boxes[b]) || a - b);
  return { draw, keep };
}

// Storage answers 400 for an expired token, and 401 or 403 for a refused one.
const refused = new Set([400, 401, 403]);

// Reads `begin` to `end` (not included). A refused part gets one new link and one
// more try. `refresh` returns null when the database no longer lets this person
// read the document.
export function createPartReader(
  firstUrl: string,
  refresh: () => Promise<string | null>,
  fetcher: typeof fetch = (input, init) => fetch(input, init),
): (begin: number, end: number) => Promise<Uint8Array> {
  let url = firstUrl;
  let refreshing: Promise<void> | null = null;

  return async function read(begin, end) {
    const get = (from: string) => fetcher(from, { headers: { Range: `bytes=${begin}-${end - 1}` } });
    const used = url;
    let response = await get(used);

    if (refused.has(response.status)) {
      // Many parts run out at once; they share one new link.
      if (url === used) {
        refreshing ??= refresh()
          .then((next) => {
            if (next === null) throw new Error(noAccessMessage);
            url = next;
          })
          .finally(() => {
            refreshing = null;
          });
        await refreshing;
      }
      response = await get(url);
    }

    if (!response.ok) throw new Error(`The document could not be fetched (HTTP ${response.status}).`);
    const bytes = new Uint8Array(await response.arrayBuffer());
    return response.status === 206 ? bytes : bytes.slice(begin, end);
  };
}
