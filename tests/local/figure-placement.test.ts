// Scores PDF picture placement against a hand-checked answer file for real
// papers. The papers and the answers are private (the repository is public),
// so this runs only where they exist and is skipped everywhere else, CI included.
//
//   PAPERS_DIR=C:/Cospire/Mocks npx vitest run tests/local/figure-placement.test.ts
//   DRAFT=1 ... writes a draft answer file and every picture as PNG to DRAFT_OUT
//
// Answer file: <PAPERS_DIR>/figure-truth.json
//   { "<paper path>": { "<n>": "Logical Reasoning|solution|3" | "skip" } }
//   a shared set's chart is "<section>|set|<the set's first question>"
//   "_sections": ["Quantitative Aptitude", ...] the paper's sections in order,
//   so an anchor naming a section by position ("#2") can be checked
// "skip" = not a question's picture (a logo, a cover). "?" in a draft = unsure.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { expect, it } from "vitest";

import { readPdf } from "@/features/question-bank/pdf";
import type { FigureAnchor } from "@/features/question-bank/figure-anchors-types";

const dir = process.env.PAPERS_DIR ?? "";
const truthPath = join(dir, "figure-truth.json");

function pdfsIn(root: string): string[] {
  return readdirSync(root).flatMap((name) => {
    const path = join(root, name);
    if (statSync(path).isDirectory()) return pdfsIn(path);
    return name.toLowerCase().endsWith(".pdf") ? [path] : [];
  });
}

const key = (anchor: FigureAnchor | undefined) =>
  anchor && anchor.number !== null ? `${anchor.section ?? "-"}|${anchor.set ? "set" : anchor.part}|${anchor.number}` : "unplaced";

// Right when it names the same place, or when a chart printed after question
// k is the passage of the set opening at k + 1: attachByAnchor moves such a
// chart onto that set, so the anchor alone is not wrong.
function sameSpot(want: string, got: string): boolean {
  if (want === got) return true;
  const set = /^(.*)\|set\|(\d+)$/.exec(want);
  return set !== null && got === `${set[1]}|question|${Number(set[2]) - 1}`;
}

// The paper's own text around a picture: what a person checks the answer against.
function around(text: string, n: number): string {
  const at = text.indexOf(`[[figure:${n}]]`);
  if (at < 0) return "";
  const squash = (s: string) => s.replace(/\[\[figure:\d+\]\]/g, "▣").replace(/\s+/g, " ").trim();
  return `${squash(text.slice(Math.max(0, at - 90), at))} ⟦HERE⟧ ${squash(text.slice(at + `[[figure:${n}]]`.length, at + 120))}`;
}

it.skipIf(!dir || !existsSync(dir))("picture placement on real papers", { timeout: 300_000 }, async () => {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const truth: Record<string, Record<string, string> & { _sections?: string[] }> = existsSync(truthPath) ? JSON.parse(readFileSync(truthPath, "utf8")) : {};
  const draft: Record<string, Record<string, string>> = {};
  const contexts: string[] = [];
  const wrong: string[] = [];
  let right = 0;
  let checked = 0;

  for (const path of pdfsIn(dir)) {
    const name = relative(dir, path).replace(/\\/g, "/");
    const paper = await readPdf(new Uint8Array(readFileSync(path)), pdfjs as never);
    const anchors = new Map((paper.figureAnchors ?? []).map((anchor) => [anchor.n, anchor]));
    draft[name] = {};
    if (process.env.DRAFT) {
      mkdirSync(process.env.DRAFT_OUT ?? ".", { recursive: true });
      writeFileSync(join(process.env.DRAFT_OUT ?? ".", `${name.replace(/[^\w.-]+/g, "_")}.txt`), paper.text);
    }
    for (const figure of paper.figures) {
      const order = (truth[name]?._sections ?? []) as string[];
      const got = key(anchors.get(figure.n)).replace(/^#(\d+)\|/, (whole, k: string) => (order[Number(k) - 1] ? `${order[Number(k) - 1]}|` : whole));
      draft[name][figure.n] = got;
      contexts.push(`${name} #${figure.n} → ${got}\n    ${around(paper.text, figure.n)}`);
      if (process.env.DRAFT && figure.bytes) {
        const out = join(process.env.DRAFT_OUT ?? ".", name.replace(/[^\w.-]+/g, "_"));
        mkdirSync(out, { recursive: true });
        writeFileSync(join(out, `${figure.n}.png`), figure.bytes);
      }
      const want = truth[name]?.[figure.n];
      if (want === undefined || want === "skip") continue;
      checked += 1;
      if (sameSpot(want, got)) right += 1;
      else {
        // Same question and part under another section name: the paper had no
        // usable heading, so the number alone cannot say which section.
        const tail = (spot: string) => spot.split("|").slice(1).join("|");
        const why = got !== "unplaced" && (tail(want) === tail(got) || sameSpot(`x|${tail(want)}`, `x|${tail(got)}`)) ? "section only" : "wrong place";
        wrong.push(`${why.padEnd(12)} ${name} #${figure.n}: placed ${got}, belongs ${want}`);
      }
    }
  }

  if (process.env.DRAFT) {
    const out = process.env.DRAFT_OUT ?? ".";
    writeFileSync(join(out, "figure-truth.draft.json"), `${JSON.stringify(draft, null, 2)}\n`);
    writeFileSync(join(out, "contexts.txt"), contexts.join("\n"));
  }
  const sectionOnly = wrong.filter((line) => line.startsWith("section only")).length;
  console.log(`\nPlacement: ${right}/${checked} right · ${sectionOnly} right place but wrong section · ${wrong.length - sectionOnly} wrong place${wrong.length ? `\n${wrong.sort().join("\n")}` : ""}`);
  expect(wrong).toEqual([]);
});
