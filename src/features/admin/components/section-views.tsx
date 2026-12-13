import Link from "next/link";

import type { SectionView } from "../section-views";

export { pickView, type SectionView } from "../section-views";

// Tabs for a page's views: plain links, so they work with scripting off.

export function SectionTabs({ current, views }: { current: string; views: SectionView[] }) {
  return (
    <nav aria-label="Section views" className="tabs">
      {views.map((view) => (
        <Link
          aria-current={view.key === current ? "page" : undefined}
          className={`tabs__link${view.key === current ? " tabs__link--current" : ""}`}
          href={view.href}
          key={view.key}
        >
          {view.label}
        </Link>
      ))}
    </nav>
  );
}
