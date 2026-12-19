// Local-only measurement harness for figure placement. The Client's papers and
// answer files live outside the repository and are only read from their absolute
// paths at run time; CI has none of them and skips every case.
//
// The anchor modules (`figure-anchors.ts`, `anchor-match.ts`) are built in
// parallel, so they are loaded defensively here: until they land, this reports
// the unplaced figures and still passes as long as each PDF reads.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { afterAll, it } from "vitest";

import { placeUnlabelledFigures } from "@/features/question-bank/import-review";
import { type ImportedItem, parseImportedQuestions } from "@/features/question-bank/import-spec";
import { type PdfJs, readPdf } from "@/features/question-bank/pdf";

const muPdfPath = "C:/Cospire/Mocks/MU Mocks/MU Mock 2.pdf";
const muAnswerPath = "C:/Cospire/claude-design-import/model-answer.json";
const ashokaPdfPath = "C:/Cospire/Mocks/Ashoka Mocks/ASHOKA MOCK 2 .pdf";
const mesaPdfPath = "C:/Cospire/Mocks/Mesa Mocks/Mesa Mock-2.pdf";
const reportPath = "C:/Cospire/claude-design-import/figure-placement-report.md";

const timeout = 180_000;
const pdfjsLegacy = pdfjs as unknown as PdfJs;

type PaperWithAnchors = Awaited<ReturnType<typeof readPdf>> & { figureAnchors?: unknown };

const reportSections = new Map<string, string[]>();

function addSection(key: string, lines: string[]): void {
  reportSections.set(key, lines);
}

afterAll(() => {
  if (reportSections.size === 0) return;
  const order = ["mu", "ashoka", "mesa"];
  const blocks = order.flatMap((key) => reportSections.get(key) ?? []);
  const report = [
    "# Figure placement measurement report",
    "",
    `Generated locally at ${new Date().toISOString()}. Not part of the repository; the papers stay private.`,
    "",
    ...blocks,
  ].join("\n");
  mkdirSync(dirname(reportPath), { recursive: true });
  writeFileSync(reportPath, report, "utf8");
});

// Dynamic, non-literal import so TypeScript and the build do not require the
// parallel workers' modules to exist yet.
async function loadModule(name: string): Promise<unknown> {
  try {
    const loaded: unknown = await import(`../../src/features/question-bank/${name}.ts`);
    return loaded;
  } catch {
    return null;
  }
}

function exportedFunction(module: unknown, name: string): ((...args: unknown[]) => unknown) | null {
  if (typeof module !== "object" || module === null || !(name in module)) return null;
  const value = (module as Record<string, unknown>)[name];
  return typeof value === "function" ? (value as (...args: unknown[]) => unknown) : null;
}

function field(value: unknown, key: string): unknown {
  if (typeof value !== "object" || value === null) return undefined;
  return (value as Record<string, unknown>)[key];
}

function show(value: unknown): string {
  if (value === undefined || value === null || value === "") return "none";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

function anchorsOnPaper(paper: PaperWithAnchors): unknown[] {
  return Array.isArray(paper.figureAnchors) ? paper.figureAnchors : [];
}

async function resolveAnchors(
  paper: PaperWithAnchors,
  text: string,
): Promise<{ anchors: unknown[]; source: string }> {
  if (Array.isArray(paper.figureAnchors)) return { anchors: paper.figureAnchors, source: "paper.figureAnchors" };
  const anchorModule = await loadModule("figure-anchors");
  const anchorFn = exportedFunction(anchorModule, "anchorFigures");
  if (!anchorFn) return { anchors: [], source: "unavailable (anchor modules not in this checkout)" };
  const produced = anchorFn(text);
  return {
    anchors: Array.isArray(produced) ? produced : [],
    source: "anchorFigures(paper.text)",
  };
}

function placementsByFigure(items: ImportedItem[]): Map<number, string[]> {
  const found = new Map<number, Set<string>>();
  const add = (n: number, where: string) => {
    const set = found.get(n) ?? new Set<string>();
    set.add(where);
    found.set(n, set);
  };
  items.forEach((item, index) => {
    if (!item.parsed) return;
    for (const n of item.parsed.figures) add(n, `${index}:question`);
    for (const n of item.parsed.solutionFigures) add(n, `${index}:solution`);
  });
  return new Map([...found.entries()].map(([n, set]) => [n, [...set].sort()]));
}

function markerContexts(text: string, n: number): Array<{ before: string[]; after: string[] }> {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
  const needle = `[[figure:${n}]]`;
  const contexts: Array<{ before: string[]; after: string[] }> = [];
  lines.forEach((line, index) => {
    if (!line.includes(needle)) return;
    contexts.push({
      before: lines.slice(Math.max(0, index - 2), index),
      after: lines.slice(index + 1, index + 3),
    });
  });
  return contexts;
}

function describePlacements(entries: string[] | undefined): string {
  return entries && entries.length > 0 ? entries.join(", ") : "none";
}

function anchorReport(paper: PaperWithAnchors, anchors: unknown[], sourceLabel: string, pdfLabel: string): string[] {
  const lines = [
    `- PDF: \`${pdfLabel}\``,
    `- Read without throwing: yes`,
    `- Figures in PDF: ${paper.figures.length}`,
    `- Anchor source: ${sourceLabel}`,
    `- Anchors: ${anchors.length}`,
    "",
  ];
  if (anchors.length === 0) {
    lines.push("_No anchors to report._", "");
    return lines;
  }
  anchors.forEach((anchor, index) => {
    const n = Number(field(anchor, "n"));
    const parts = [`n=${show(field(anchor, "n"))}`];
    const page = field(anchor, "page");
    if (page !== undefined && page !== null) parts.push(`page=${show(page)}`);
    parts.push(
      `section=${show(field(anchor, "section"))}`,
      `number=${show(field(anchor, "number"))}`,
      `part=${show(field(anchor, "part"))}`,
      `set=${show(field(anchor, "set"))}`,
    );
    lines.push(`### Anchor ${index + 1}`, "", parts.join(" | "), "");
    const known = ["section", "number", "part", "set"].some((key) => field(anchor, key) !== undefined);
    if (!known) lines.push(`Raw anchor: \`${JSON.stringify(anchor)}\``, "");
    if (Number.isFinite(n)) {
      const contexts = markerContexts(paper.text, n);
      if (contexts.length === 0) {
        lines.push(`_No \`[[figure:${n}]]\` marker line found in paper.text._`, "");
      } else {
        contexts.forEach((context, contextIndex) => {
          if (contexts.length > 1) lines.push(`Marker occurrence ${contextIndex + 1}:`, "");
          lines.push(
            `- Before: ${context.before.map((line) => `"${line}"`).join(" / ") || "none"}`,
            `- After: ${context.after.map((line) => `"${line}"`).join(" / ") || "none"}`,
            "",
          );
        });
      }
    }
  });
  return lines;
}

it.skipIf(!existsSync(muPdfPath) || !existsSync(muAnswerPath))(
  "measures MU Mock 2 figure placement against the labelled answer",
  { timeout },
  async () => {
    const answerRaw = readFileSync(muAnswerPath, "utf8");
    const pdfBytes = new Uint8Array(readFileSync(muPdfPath));
    const paper = (await readPdf(pdfBytes, pdfjsLegacy)) as PaperWithAnchors;
    const figureNumbers = paper.figures.map((figure) => figure.n);

    // Ground truth: the untouched answer's own [[figure:N]] labels, read by the
    // same parser that reads the stripped copy.
    const truthOutcome = parseImportedQuestions(answerRaw);
    const truth = placementsByFigure(truthOutcome.items);

    // What the pipeline does with every label stripped.
    const stripped = answerRaw.replace(/\[\[figure:\d+\]\]/g, "");
    const strippedOutcome = parseImportedQuestions(stripped);
    let items = strippedOutcome.items;

    const anchors = anchorsOnPaper(paper);
    const anchorMatch = await loadModule("anchor-match");
    const attach = exportedFunction(anchorMatch, "attachByAnchor");
    let attachStatus = "unavailable (anchor modules not in this checkout)";
    if (attach) {
      const returned = attach(items, anchors);
      if (Array.isArray(returned)) items = returned as ImportedItem[];
      attachStatus = `ran with ${anchors.length} anchors`;
    }
    placeUnlabelledFigures(items, paper.text, figureNumbers);
    const observed = placementsByFigure(items);

    const allFigures = [...new Set([...figureNumbers, ...truth.keys(), ...observed.keys()])].sort((a, b) => a - b);
    let correct = 0;
    let wrong = 0;
    let unplaced = 0;
    const rows: string[] = [];

    for (const n of allFigures) {
      const expected = [...(truth.get(n) ?? [])].sort();
      const got = [...(observed.get(n) ?? [])].sort();
      const same = expected.length === got.length && expected.every((entry, index) => entry === got[index]);
      let outcome: "correct" | "wrong" | "unplaced";
      if (same && expected.length > 0) {
        outcome = "correct";
        correct += 1;
      } else if (got.length === 0) {
        outcome = "unplaced";
        unplaced += 1;
      } else {
        outcome = "wrong";
        wrong += 1;
      }
      rows.push(`| ${n} | ${describePlacements(expected)} | ${describePlacements(got)} | ${outcome} |`);
    }

    console.log(
      `[figure-placement] MU Mock 2: correct=${correct} wrong=${wrong} unplaced=${unplaced} total=${allFigures.length}`,
    );

    addSection("mu", [
      "## MU Mock 2",
      "",
      `- PDF: \`${muPdfPath}\``,
      `- Answer (ground truth): \`${muAnswerPath}\``,
      `- Read without throwing: yes`,
      `- Figures in PDF: ${figureNumbers.length}`,
      `- Truth placements (unstripped answer): ${[...truth.values()].reduce((sum, entries) => sum + entries.length, 0)}`,
      `- Stripped parse items: ${items.length}`,
      `- attachByAnchor: ${attachStatus}`,
      "",
      "### Summary",
      "",
      `- correct: ${correct}`,
      `- wrong: ${wrong}`,
      `- unplaced: ${unplaced}`,
      "",
      "### Per figure",
      "",
      "| Figure | Truth (item:side) | Observed (item:side) | Result |",
      "|---|---|---|---|",
      ...rows,
      "",
    ]);
  },
);

it.skipIf(!existsSync(ashokaPdfPath))(
  "reports Ashoka Mock 2 figure anchors",
  { timeout },
  async () => {
    const paper = (await readPdf(new Uint8Array(readFileSync(ashokaPdfPath)), pdfjsLegacy)) as PaperWithAnchors;
    const { anchors, source } = await resolveAnchors(paper, paper.text);
    console.log(`[figure-placement] Ashoka Mock 2: anchors=${anchors.length} figures=${paper.figures.length}`);
    addSection("ashoka", ["## Ashoka Mock 2", "", ...anchorReport(paper, anchors, source, ashokaPdfPath)]);
  },
);

it.skipIf(!existsSync(mesaPdfPath))(
  "reports Mesa Mock-2 figure anchors",
  { timeout },
  async () => {
    const paper = (await readPdf(new Uint8Array(readFileSync(mesaPdfPath)), pdfjsLegacy)) as PaperWithAnchors;
    const { anchors, source } = await resolveAnchors(paper, paper.text);
    console.log(`[figure-placement] Mesa Mock-2: anchors=${anchors.length} figures=${paper.figures.length}`);
    addSection("mesa", ["## Mesa Mock-2", "", ...anchorReport(paper, anchors, source, mesaPdfPath)]);
  },
);
