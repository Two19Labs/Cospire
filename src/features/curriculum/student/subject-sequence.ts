// Pure ordering rules for the subject study screen: one flat sequence across
// every module of a subject (modules in attached order, then subject-level
// items), and the item before and after a given one. Kept out of `queries/`
// because that is `server-only` and unreachable from a unit test.

export interface SequencedItem {
  id: number;
}

// Where an item opens in the subject study screen.
export function subjectItemHref(courseId: number, subjectId: number, itemId: number): string {
  return `/student/programmes/${courseId}/subjects/${subjectId}?item=${itemId}`;
}

// The subject's items in the order a student moves through them.
export function subjectSequence<T extends SequencedItem>(
  modules: { items: T[] }[],
  directItems: T[],
): T[] {
  return [...modules.flatMap((module) => module.items), ...directItems];
}

// The item after `currentId`, crossing module boundaries; null at the end or
// when the id is not in this sequence.
export function nextItemId(sequence: readonly SequencedItem[], currentId: number): number | null {
  const index = sequence.findIndex((item) => item.id === currentId);
  if (index < 0 || index >= sequence.length - 1) return null;
  return sequence[index + 1].id;
}

// The item before `currentId`, crossing module boundaries; null at the start or
// when the id is not in this sequence.
export function previousItemId(sequence: readonly SequencedItem[], currentId: number): number | null {
  const index = sequence.findIndex((item) => item.id === currentId);
  return index <= 0 ? null : sequence[index - 1].id;
}

// Which item the URL's `?item=` selects. An id not in this subject (stale
// link, wrong subject, tampered URL) falls back to the first item.
export function resolveSelectedItemId(
  sequence: readonly SequencedItem[],
  requested: number | null,
): number | null {
  if (requested !== null && sequence.some((item) => item.id === requested)) return requested;
  return sequence[0]?.id ?? null;
}
