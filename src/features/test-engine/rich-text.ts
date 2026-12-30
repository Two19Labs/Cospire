// Finds the tables and fractions in the plain text of a question, option or
// solution. Display only: nothing here is stored, scored or sent back, and
// every character of the text is still in what is drawn. When unsure, a piece
// is left as the text it was.

export type Block = { kind: "text"; text: string } | { kind: "table"; rows: string[][] };

export type Piece = string | { den: string; num: string; open: string; mid: string; close: string };

// A row is split only on pipes that stand alone, with space (or the line's
// edge) on both sides, so `|x² − 4|` is never a row.
function cellsOf(line: string): string[] | null {
  const text = line.trim();
  const pipes = text.match(/\|/g)?.length ?? 0;
  if (!pipes || (text.match(/(?<!\S)\|(?!\S)/g)?.length ?? 0) !== pipes) return null;
  const cells = text.split("|").map((cell) => cell.trim());
  return cells.some((cell) => cell !== "") ? cells : null;
}

export function blocksOf(text: string): Block[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const rows = lines.map(cellsOf);
  const blocks: Block[] = [];
  let plain: string[] = [];
  const flush = () => {
    if (plain.length) blocks.push({ kind: "text", text: plain.join("\n") });
    plain = [];
  };

  for (let start = 0; start < lines.length; ) {
    const width = rows[start]?.length;
    let end = start + 1;
    while (width && rows[end]?.length === width) end += 1;
    if (!width || end - start < 2) {
      plain.push(lines[start]);
      start += 1;
      continue;
    }
    let table = rows.slice(start, end) as string[][];
    // Outer pipes on every row (`| a | b |`) are a border, not empty columns.
    if (table.every((row) => row.length > 3 && row[0] === "" && row[row.length - 1] === "")) {
      table = table.map((row) => row.slice(1, -1));
    }
    flush();
    blocks.push({ kind: "table", rows: table });
    start = end;
  }
  flush();
  return blocks;
}

// `120/30`, but not a date (`29/12/2026`), a unit (`km/h`), a power (`x^2/4`)
// or part of a longer word or chain.
const plainFraction = String.raw`(?<![\p{L}\p{N}_/.,^√])(\d+(?:[.,]\d+)*)/(\d+(?:[.,]\d+)*)(?![\p{L}\p{N}_/^!]|[.,]\d)`;
// `(x + 3)/(x − 2)`: one level of brackets each side, and not `f(x)/…`.
const bracketFraction = String.raw`(?<![\p{L}\p{N}_)\]/^√!])\(([^()/|\n]+)\)/\(([^()/|\n]+)\)(?![\p{L}\p{N}_(/^!])`;
const fraction = new RegExp(`${bracketFraction}|${plainFraction}`, "gu");

// Arithmetic or single letters; two letters together means words.
const isSum = (part: string) => /[\p{N}\p{L}]/u.test(part) && !/\p{L}{2}/u.test(part);

export function piecesOf(text: string): Piece[] {
  const pieces: Piece[] = [];
  let last = 0;
  for (const match of text.matchAll(fraction)) {
    const [whole, top, bottom, num, den] = match;
    if (top !== undefined && !(isSum(top) && isSum(bottom))) continue;
    if (match.index > last) pieces.push(text.slice(last, match.index));
    pieces.push(
      top === undefined
        ? { close: "", den, mid: "/", num, open: "" }
        : { close: ")", den: bottom, mid: ")/(", num: top, open: "(" },
    );
    last = match.index + whole.length;
  }
  if (last < text.length) pieces.push(text.slice(last));
  return pieces;
}
