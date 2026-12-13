import type { ReactNode } from "react";

// The v9 empty state: a line drawing, a heading, one sentence and one way
// forward, centred in a white card. Pass one of the drawings from
// `./illustrations` as `art`, and the button or link as `children`.
export function EmptyState({
  art,
  children,
  description,
  title,
}: {
  art?: ReactNode;
  children?: ReactNode;
  description?: ReactNode;
  title: string;
}) {
  return (
    <section className="empty-state">
      {art ? <div className="empty-state__art">{art}</div> : null}
      <h2>{title}</h2>
      {description ? <p>{description}</p> : null}
      {children}
    </section>
  );
}
