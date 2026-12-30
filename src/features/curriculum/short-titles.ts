// "MUSAT DSAI Mock 1" to "Mock 4" on a page that already names the course: the
// words every title starts with are dropped, keeping one before a bare number.
// The admin's lists keep the full names (the Client, 2026-12-30).
export function shortTitles(titles: string[]): string[] {
  if (titles.length < 2) return titles;
  const words = titles.map((title) => title.trim().split(/\s+/));
  const shortest = Math.min(...words.map((entry) => entry.length));
  let shared = 0;
  while (shared < shortest - 1 && words.every((entry) => entry[shared] === words[0]![shared])) shared += 1;
  if (shared > 0 && words.some((entry) => /^\W*\d/.test(entry[shared]!))) shared -= 1;
  return words.map((entry) => entry.slice(shared).join(" "));
}
