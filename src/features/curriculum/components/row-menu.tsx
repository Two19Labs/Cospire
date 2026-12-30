"use client";

import { useEffect, useRef, type ReactNode } from "react";

// The "more" menu at the end of a v9 row: the functions v9's row has no button
// for (detach, remove, move a subject). A <details>, styled in
// `src/app/admin/admin.css`. Use links or `<form>`s with a SubmitButton, and
// give the buttons `className="row-menu__item"`.
//
// A click anywhere else and Escape close it. The shared `name` makes the menus
// exclusive, so opening one by keyboard closes another.
export function RowMenu({ children, label }: { children: ReactNode; label: string }) {
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const element = menu.current;
      if (element?.open && !element.contains(event.target as Node)) element.open = false;
    }
    function onKeyDown(event: KeyboardEvent) {
      const element = menu.current;
      if (event.key !== "Escape" || !element?.open) return;
      // Hand focus back only if it was in the menu: a panel may hold it.
      const inside = element.contains(document.activeElement);
      element.open = false;
      if (inside) element.querySelector("summary")?.focus();
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <details className="row-menu" name="row-menu" ref={menu}>
      <summary aria-label={label}>
        <svg aria-hidden="true" className="icon" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.4" viewBox="0 0 24 24">
          <path d="M5 12h.01M12 12h.01M19 12h.01" />
        </svg>
      </summary>
      <div className="row-menu__list">{children}</div>
    </details>
  );
}
