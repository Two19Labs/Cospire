// A section's views, and which one an address asks for. Pure, so the rule is
// tested once (`section-views.test.ts`).
//
// v9 opens every section on its list, with the create action as a button in
// the page header, so there is no landing page of cards any more.

export interface SectionView {
  description: string;
  href: string;
  key: string;
  label: string;
}

// Which view a page shows: the one named by `?view=`, otherwise the fallback
// (a save's notice, a search, a page number and a bare visit all land there).
export function pickView(
  params: Record<string, string | string[] | undefined>,
  views: SectionView[],
  fallback: string,
): string {
  const view = typeof params.view === "string" ? params.view : undefined;
  return view && views.some((entry) => entry.key === view) ? view : fallback;
}
