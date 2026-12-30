// A section's essays are a choice ("choose 1 of 2"): one of them counts. The
// scorer already keeps the better-marked one (`bestEssayPerSection`); this says
// which ones to leave out of the totals, so an unused topic is neither
// "skipped" nor marks the student could have had.

export interface EssayRow {
  answered: boolean;
  id: number;
  // As scored. The scorer gives an essay that does not count 0.
  marksAwarded: number | null;
  sectionId: number;
}

// The ids that do not count. The one that does, in each section: the best
// marked, else one that is written, else the first.
export function essaysNotCounted(essays: EssayRow[]): Set<number> {
  const worth = (row: EssayRow) => (row.answered ? (row.marksAwarded ?? -1) : -2);
  const counted = new Map<number, EssayRow>();
  for (const essay of essays) {
    const standing = counted.get(essay.sectionId);
    if (!standing || worth(essay) > worth(standing)) counted.set(essay.sectionId, essay);
  }
  return new Set(essays.filter((essay) => counted.get(essay.sectionId) !== essay).map((essay) => essay.id));
}

// Words, counted the way a person would: runs of non-space.
export function wordCount(text: string): number {
  const trimmed = text.trim();
  return trimmed === "" ? 0 : trimmed.split(/\s+/).length;
}
