// "How was this class?" (Client review, December 2026). Pure, so the rules a
// form cannot be trusted with are unit tested.

export interface ClassRating {
  comment: string | null;
  stars: number;
}

export const maxComment = 1000;

// Asked once this much of the recording is watched: "Complete and Continue"
// leaves the page, so waiting for it would ask nobody.
export const askAtPercent = 90;

export function parseRating(stars: unknown, comment: unknown): ClassRating | null {
  const value = typeof stars === "string" && /^[1-5]$/.test(stars) ? Number(stars) : null;
  if (value === null) return null;
  const text = typeof comment === "string" ? comment.replace(/\r\n/g, "\n").trim() : "";
  if (text.length > maxComment) return null;
  return { comment: text || null, stars: value };
}
