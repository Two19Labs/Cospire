import type { ReactNode } from "react";

// The "more" menu at the end of a v9 row: the functions v9's row has no button
// for (detach, remove, move a subject). A <details>, so it needs no JavaScript;
// styled in `src/app/admin/admin.css`. Put `<form>`s in it, each ending in a
// SubmitButton, and give the buttons `className="row-menu__item"`.
//
// ponytail: it does not close on a click outside. Add a client wrapper if that matters.
export function RowMenu({ children, label }: { children: ReactNode; label: string }) {
  return (
    <details className="row-menu">
      <summary aria-label={label}>
        <svg aria-hidden="true" className="icon" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.4" viewBox="0 0 24 24">
          <path d="M5 12h.01M12 12h.01M19 12h.01" />
        </svg>
      </summary>
      <div className="row-menu__list">{children}</div>
    </details>
  );
}
