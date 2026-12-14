export interface PreviewPart {
  id: number;
  score: number | null;
  tag: string | null;
  title: string;
  weight: number;
}

// The report's total out of 100: each score (0 to 10) times its weight (%),
// summed, over ten, to one decimal. It is the same sum the database trigger
// keeps in `ars_reports.overall_score`, so the live preview agrees with what
// the page shows after a save. Null until at least one part has a score.
export function previewTotal(parts: readonly Pick<PreviewPart, "score" | "weight">[]): number | null {
  let sum = 0;
  let scored = 0;
  for (const part of parts) {
    if (part.score === null || !Number.isFinite(part.score)) continue;
    sum += Math.max(0, Math.min(10, part.score)) * part.weight;
    scored += 1;
  }
  return scored === 0 ? null : Math.round(sum) / 10;
}
