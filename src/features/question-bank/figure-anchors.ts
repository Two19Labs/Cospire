import type { FigureAnchor } from "./figure-anchors-types";
import { classifyLine } from "./line-kind";
import { linesOf, type PdfPageLayout, type PdfPlacedImage } from "./pdf-text";

type Part = FigureAnchor["part"];

interface Block {
  number: number;
  part: Part;
  section: string | null;
  set: boolean;
}

interface Opener {
  block: Block;
  // The y of the next label, heading or directions line below this one on the
  // page, or null when the block runs to the bottom of the page.
  closeY: number | null;
  kind: "directions" | "label";
  y: number;
}

interface StateEvent {
  part: Part;
  section: string | null;
  y: number;
}

const sectionNames = new Set(["Quantitative Aptitude", "Logical Reasoning", "Data Interpretation", "Verbal Ability and Reading Comprehension"]);

// A label printed just below a picture's bottom edge still sits beside it.
const besideSlack = 4;

function anchorFor(block: Block): Omit<FigureAnchor, "n"> {
  return { number: block.number, part: block.part, section: block.section, set: block.set };
}

function anchorImage(
  image: PdfPlacedImage,
  openers: Opener[],
  incomingBlock: Block | null,
  incomingCloseY: number | null,
  stateEvents: StateEvent[],
  pageStart: { part: Part; section: string | null },
): Omit<FigureAnchor, "n"> {
  // A number printed beside the picture wins, the topmost if several do.
  let beside: Opener | null = null;
  for (const opener of openers) {
    if (opener.kind !== "label") continue;
    if (opener.y < image.bottom - besideSlack || opener.y > image.top + besideSlack) continue;
    if (!beside || opener.y > beside.y) beside = opener;
  }
  if (beside) return anchorFor(beside.block);

  // Otherwise the block still open above the picture's top on this page.
  let above: Opener | null = null;
  for (const opener of openers) {
    if (opener.y < image.top) continue;
    if (opener.closeY !== null && image.top < opener.closeY) continue;
    if (!above || opener.y < above.y) above = opener;
  }
  if (above) return anchorFor(above.block);

  // A picture at the top of a continuation page keeps the previous page's block.
  if (incomingBlock && (incomingCloseY === null || image.top >= incomingCloseY)) {
    return anchorFor(incomingBlock);
  }

  // No block: keep the heading and part in force at this height.
  let section = pageStart.section;
  let part = pageStart.part;
  for (const event of stateEvents) {
    if (event.y < image.top) continue;
    section = event.section;
    part = event.part;
  }
  return { number: null, part, section, set: false };
}

// `figureKeys[N - 1]` is the key of figure N, exactly as `layoutPdfText`
// returns it.
export function anchorFigures(pages: PdfPageLayout[], figureKeys: string[]): FigureAnchor[] {
  const anchors = new Map<string, Omit<FigureAnchor, "n">>();
  const seenHeadings = new Set<string>();
  let solutionsOpened = false;
  let section: string | null = null;
  let part: Part = "question";
  let openBlock: Block | null = null;

  for (const page of pages) {
    const pageStart = { part, section };
    const incomingBlock = openBlock;
    let incomingCloseY: number | null = null;

    const lines = linesOf(page.items)
      .map((line) => ({ ...line, kind: classifyLine(line.text) }))
      .sort((a, b) => b.y - a.y);

    const openers: Opener[] = [];
    const stateEvents: StateEvent[] = [];
    let currentOpener: Opener | null = null;

    for (const line of lines) {
      const kind = line.kind;
      // An unknown capitals line seen before is a running page header: ignored.
      if (kind.kind === "heading" && !sectionNames.has(kind.section) && seenHeadings.has(kind.section)) continue;
      if (kind.kind === "heading") {
        if (incomingBlock && incomingCloseY === null) incomingCloseY = line.y;
        if (currentOpener) currentOpener.closeY = line.y;
        currentOpener = null;
        openBlock = null;

        section = kind.section;
        // A known section's heading seen again opens its solutions.
        if (solutionsOpened || seenHeadings.has(kind.section)) {
          part = "solution";
        } else {
          seenHeadings.add(kind.section);
          part = "question";
        }
        stateEvents.push({ part, section, y: line.y });
      } else if (kind.kind === "solutions") {
        // Opens the solutions for good, and ends the question block above it.
        if (incomingBlock && incomingCloseY === null) incomingCloseY = line.y;
        if (currentOpener) currentOpener.closeY = line.y;
        currentOpener = null;
        openBlock = null;
        solutionsOpened = true;
        part = "solution";
        stateEvents.push({ part, section, y: line.y });
      } else if (kind.kind === "directions") {
        if (incomingBlock && incomingCloseY === null) incomingCloseY = line.y;
        if (currentOpener) currentOpener.closeY = line.y;
        const block: Block = { number: kind.first, part, section, set: true };
        currentOpener = { block, closeY: null, kind: "directions", y: line.y };
        openers.push(currentOpener);
        openBlock = block;
      } else if (kind.kind === "label") {
        if (incomingBlock && incomingCloseY === null) incomingCloseY = line.y;
        if (currentOpener) currentOpener.closeY = line.y;
        const block: Block = {
          number: kind.number,
          part: kind.solution ? "solution" : part,
          section,
          set: false,
        };
        currentOpener = { block, closeY: null, kind: "label", y: line.y };
        openers.push(currentOpener);
        openBlock = block;
      }
    }

    for (const image of page.images) {
      anchors.set(
        image.key,
        anchorImage(image, openers, incomingBlock, incomingCloseY, stateEvents, pageStart),
      );
    }
  }

  return figureKeys.map((key, index) => {
    const found = anchors.get(key);
    return {
      n: index + 1,
      number: found?.number ?? null,
      part: found?.part ?? "question",
      section: found?.section ?? null,
      set: found?.set ?? false,
    };
  });
}
