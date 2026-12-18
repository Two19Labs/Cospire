import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { openDocumentItemAction } from "@/features/curriculum/actions/record-progress";
import { studentItemHref, type CurriculumItemType } from "@/features/curriculum/curriculum";
import { SubmitButton } from "@/shared/ui";
import { ScrollPanel } from "@/shared/ui/scroll-panel";

// The two things v9 puts around a single item: an outline of its module (every
// item, this one in bold, done ones ticked) and a "Next: ..." button to the
// item after it. Both read the same list the module page shows, in the same
// order, so neither can point somewhere the student does not already hold.

export interface OutlineItem {
  id: number;
  refId: number | null;
  title: string;
  type: CurriculumItemType;
}

export function ItemOutline({
  complete,
  courseId,
  currentId,
  heading,
  items,
  moduleId,
}: {
  complete: Set<number>;
  courseId: number;
  currentId: number;
  heading: string;
  items: OutlineItem[];
  moduleId: number | null;
}) {
  const rows = items.map((item) => {
        const href = studentItemHref(courseId, item, moduleId);
        const done = complete.has(item.id);
        const body = (
          <>
            <span aria-hidden="true" className={`chk${done ? " on" : ""}`}>
              {done ? <Icon name="check" /> : null}
            </span>
            <span>{item.title}</span>
            {done ? <span className="sr-only"> (done)</span> : null}
          </>
        );
        // A document opens through a form so that opening it records progress;
        // it is listed here without a link rather than opened by a GET.
        return href && item.id !== currentId ? (
          <Link href={href} key={item.id}>
            {body}
          </Link>
        ) : (
          <span aria-current={item.id === currentId ? "page" : undefined} className="outline__row" key={item.id}>
            {body}
          </span>
        );
  });

  return (
    <nav aria-label={`${heading}: items`} className="tile outline">
      <p className="k">{heading}</p>
      {items.length > 15 ? <ScrollPanel label={`${heading} items`}>{rows}</ScrollPanel> : rows}
    </nav>
  );
}

export function NextItemButton({
  courseId,
  currentId,
  items,
  moduleId,
}: {
  courseId: number;
  currentId: number;
  items: OutlineItem[];
  moduleId: number | null;
}) {
  const index = items.findIndex((item) => item.id === currentId);
  const next = index >= 0 ? items[index + 1] : undefined;
  if (!next) return null;

  if (next.type === "document") {
    return (
      <form action={openDocumentItemAction}>
        <input name="courseId" type="hidden" value={courseId} />
        <input name="itemId" type="hidden" value={next.id} />
        {moduleId === null ? null : <input name="moduleId" type="hidden" value={moduleId} />}
        <SubmitButton pendingLabel="Opening…" variant="ghost">
          Next: {next.title}
          <Icon name="arrow" />
        </SubmitButton>
      </form>
    );
  }
  const href = studentItemHref(courseId, next, moduleId);
  if (!href) return null;
  return (
    <Link className="button button--ghost" href={href}>
      Next: {next.title}
      <Icon name="arrow" />
    </Link>
  );
}
