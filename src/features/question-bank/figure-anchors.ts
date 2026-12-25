import type { FigureAnchor, LineKind } from "./figure-anchors-types";
import { classifyLine } from "./line-kind";
import { linesOf, type PdfPageLayout, type PdfPlacedImage } from "./pdf-text";

type Part = FigureAnchor["part"];

interface Block {
  // Set once the block's answer line is seen, on any page.
  answered?: boolean;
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
  // A solution's own answer line ("Correct option: (a)"): the solution ends
  // there, so a picture wholly below it is not this solution's.
  answeredY?: number;
  y: number;
}

// The line that closes a worked solution: "Correct option: (b) $296",
// "Answer: 60", "Ans - C". It must carry the answer, so a bare "Answer:"
// heading does not count.
const answerLine = /^(?:correct\s+(?:option|answer|choice)|answer|ans)\.?\s*(?:is\s*)?[:\-–]\s*\S/i;

interface StateEvent {
  part: Part;
  section: string | null;
  y: number;
}

const sectionNames = new Set(["Quantitative Aptitude", "Logical Reasoning", "Data Interpretation", "Verbal Ability and Reading Comprehension", "Critical Reasoning"]);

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
  // Where the carried-over block's answer line is on this page; Infinity when
  // it was answered on an earlier page.
  incomingAnsweredY: number | null,
): Omit<FigureAnchor, "n"> {
  // A number printed beside the picture wins, the topmost if several do.
  let beside: Opener | null = null;
  for (const opener of openers) {
    if (opener.kind !== "label") continue;
    if (opener.y < image.bottom - besideSlack || opener.y > image.top + besideSlack) continue;
    if (!beside || opener.y > beside.y) beside = opener;
  }
  if (beside) return anchorFor(beside.block);

  // A picture after a solution's answer line, with the next solution's label
  // below it on this page, opens that next solution (MU Mock 2, Figure 22).
  const finished =
    openers.some(
      (opener) => opener.answeredY !== undefined && opener.y >= image.top && image.top <= opener.answeredY && (opener.closeY === null || image.top >= opener.closeY),
    ) ||
    (incomingBlock?.part === "solution" && incomingAnsweredY !== null && image.top <= incomingAnsweredY &&
      (incomingCloseY === null || image.top >= incomingCloseY));
  if (finished) {
    let next: Opener | null = null;
    for (const opener of openers) {
      if (opener.kind !== "label" || opener.block.part !== "solution" || opener.y > image.bottom) continue;
      if (!next || opener.y > next.y) next = opener;
    }
    if (next) return anchorFor(next.block);
  }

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

const restarts = (kind: LineKind, lastNumber: number) =>
  kind.kind === "label" && kind.number === 1 && lastNumber >= 3 && !kind.bare;

// First pass: for each restart of the numbering, in order, whether the run it
// opens is answers rather than questions. A restart alone cannot tell the next
// section's questions from this section's solutions, but their contents can:
// solutions carry "Answer: D" / "Correct Option: C", questions carry options
// ("a) 37 b) 38", "A. 5"). A run is answers when most of its numbers are
// answered, or when most of them have no options.
const optionLine = /^(?:options?\s*:|\(?[a-eA-E][.)]\s*\S)|\s\(?[b-eB-E][.)]\s*\S/;
function answerRuns(lines: Array<{ kind: LineKind; text: string }>): boolean[] {
  const result: boolean[] = [];
  let lastNumber = 0;
  let current: { blocks: number; answered: number; options: number } | null = null;
  let blockAnswered = false;
  let blockOptions = false;
  const endBlock = () => {
    if (!current) return;
    if (blockAnswered) current.answered += 1;
    if (blockOptions) current.options += 1;
  };
  const close = () => {
    if (!current) return;
    endBlock();
    result.push(current.blocks > 0 && (current.answered * 2 >= current.blocks || current.options * 2 < current.blocks));
  };
  for (const { kind, text } of lines) {
    if (kind.kind === "heading" || kind.kind === "solutions") {
      lastNumber = 0;
    } else if (kind.kind === "label") {
      if (restarts(kind, lastNumber)) {
        close();
        current = { answered: 0, blocks: 0, options: 0 };
      } else {
        endBlock();
      }
      if (current) current.blocks += 1;
      blockAnswered = /\b(?:answer|correct\s+(?:option|answer))\b\s*[:\-–]/i.test(text);
      blockOptions = optionLine.test(text.trim());
      lastNumber = kind.number;
    } else {
      if (answerLine.test(text.trim())) blockAnswered = true;
      if (optionLine.test(text.trim())) blockOptions = true;
    }
  }
  close();
  return result;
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

  // The paper's sections in order, as runs of numbering. A run is named by its
  // heading when it has one; otherwise "#k", the k-th section, which
  // attachByAnchor matches to the answer's k-th section. Papers without
  // headings show their shape in the numbering instead:
  //   questions 1..15 then 1 again        -> that section's solutions
  //   solutions, then a plain "1." again  -> the next section's questions
  //   solutions, then "Sol 1" again       -> the next section's solutions
  const runNames: Array<string | null> = [];
  let questionRun = -1;
  let solutionRun = -1;
  let lastNumber = 0;
  const classified = pages.map((page) =>
    linesOf(page.items)
      .map((line) => ({ ...line, kind: classifyLine(line.text) }))
      .sort((a, b) => b.y - a.y),
  );
  const allLines = classified.flat();
  const answers = answerRuns(allLines);
  // A solutions line met again, with the numbering back at 1 below it, opens
  // the next section's solutions: "Answer key ... Solutions Q1..Q30", then
  // "Answer key ... Solutions Q1..Q5". One repeated as a page header does not.
  const opensAtOne = (line: (typeof allLines)[number]) => {
    const next = allLines.slice(allLines.indexOf(line) + 1).find((entry) => entry.kind.kind === "label");
    return next?.kind.kind === "label" && next.kind.number === 1;
  };
  let solutionOpeners = new Set<string>();
  let restartCount = 0;
  const runName = (run: number) => (run < 0 ? null : (runNames[run] ?? `#${run + 1}`));
  const startQuestionRun = (name: string | null) => {
    questionRun = Math.max(questionRun, solutionRun) + 1;
    runNames[questionRun] = name;
    part = "question";
    section = runName(questionRun);
  };

  for (const [pageIndex, page] of pages.entries()) {
    const pageStart = { part, section };
    const incomingBlock = openBlock;
    let incomingCloseY: number | null = null;
    let incomingAnsweredY: number | null = incomingBlock?.answered ? Number.POSITIVE_INFINITY : null;

    const lines = classified[pageIndex];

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

        lastNumber = 0;
        // A known section's heading seen again opens its solutions.
        if (solutionsOpened || seenHeadings.has(kind.section)) {
          part = "solution";
          const run = runNames.indexOf(kind.section);
          solutionRun = run >= 0 ? run : solutionRun + 1;
          section = kind.section;
        } else {
          seenHeadings.add(kind.section);
          startQuestionRun(kind.section);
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
        lastNumber = 0;
        const run = kind.section ? runNames.indexOf(kind.section) : -1;
        const opener = line.text.trim().toLowerCase();
        const nextSection = solutionOpeners.has(opener) && opensAtOne(line);
        if (nextSection) solutionOpeners = new Set();
        solutionOpeners.add(opener);
        solutionRun = run >= 0 ? run : Math.max(0, solutionRun + (nextSection ? 1 : 0));
        section = kind.section ?? runName(solutionRun);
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
        // A section's numbering starts again at 1; anything else is a step
        // inside a solution or a number out of order, not a new run.
        const restart = restarts(kind, lastNumber);
        const answerRun = restart ? (answers[restartCount++] ?? false) : false;
        if (questionRun < 0 && !kind.solution && part === "question") startQuestionRun(section);
        if (kind.solution) {
          // "Sol 1" after questions opens this section's solutions; "Sol 1"
          // again after solutions is the next section's (its questions unnumbered).
          if (part === "question") solutionRun = Math.max(questionRun, 0);
          else if (restart) solutionRun += 1;
          part = "solution";
          section = runNames[solutionRun] ?? runName(solutionRun);
        } else if (restart) {
          if (answerRun) {
            // Answers: this section's solutions after its questions, or the
            // next section's after solutions (its questions unnumbered).
            if (part === "question") solutionRun = Math.max(questionRun, 0);
            else solutionRun += 1;
            part = "solution";
            section = runName(solutionRun);
          } else {
            startQuestionRun(null);
          }
        }
        lastNumber = kind.number;
        stateEvents.push({ part, section, y: line.y });
        const block: Block = {
          number: kind.number,
          part,
          section,
          set: false,
        };
        currentOpener = { block, closeY: null, kind: "label", y: line.y };
        openers.push(currentOpener);
        openBlock = block;
      } else if (answerLine.test(line.text.trim())) {
        if (currentOpener?.block.part === "solution" && currentOpener.answeredY === undefined) {
          currentOpener.answeredY = line.y;
          currentOpener.block.answered = true;
        } else if (!currentOpener && incomingBlock?.part === "solution" && incomingCloseY === null && incomingAnsweredY === null) {
          incomingAnsweredY = line.y;
          incomingBlock.answered = true;
        }
      }
    }

    for (const image of page.images) {
      anchors.set(
        image.key,
        anchorImage(image, openers, incomingBlock, incomingCloseY, stateEvents, pageStart, incomingAnsweredY),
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
