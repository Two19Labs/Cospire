// Pure reorder rules for SortableList.

// `ids` with `id` taken out and put at position `to`, where `to` counts slots in
// the list as it stands BEFORE the move (0 = first slot, ids.length = after the
// last). Returns the same array when nothing changes.
export function moveTo(ids: number[], id: number, to: number): number[] {
  const from = ids.indexOf(id);
  if (from < 0) return ids;
  const slot = Math.min(Math.max(to, 0), ids.length);
  const target = slot > from ? slot - 1 : slot;
  if (target === from) return ids;
  const next = ids.filter((entry) => entry !== id);
  next.splice(target, 0, id);
  return next;
}

// One place up (-1) or down (+1); the keyboard route.
export function moveBy(ids: number[], id: number, delta: -1 | 1): number[] {
  const from = ids.indexOf(id);
  if (from < 0) return ids;
  const target = from + delta;
  if (target < 0 || target >= ids.length) return ids;
  return moveTo(ids, id, delta > 0 ? target + 1 : target);
}

export function sameOrder(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}
