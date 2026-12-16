import type { ReactNode } from "react";

import { PanelFrame } from "./panel-frame";

interface PanelProps {
  children: ReactNode;
  // The page's `searchParams.panel`. The panel renders only when it equals `name`.
  current: string | string[] | undefined;
  // Search parameters this panel owns; they are removed from the URL on close.
  drop?: string[];
  // The panel's name in the URL: `?panel=<name>`. Kebab-case, unique on the page.
  name: string;
  title: string;
}

// A v9 drawer: slides in from the right over a navy scrim. Server component.
// Render it on the page unconditionally; it renders nothing unless the URL
// names it. Put a `<form action={serverAction}>` inside; on success the action
// redirects to a URL without `?panel=` and the panel is gone.
export function Panel({ children, current, drop, name, title }: PanelProps) {
  if (current !== name) return null;
  return (
    <PanelFrame drop={drop} kind="drawer" title={title}>
      {children}
    </PanelFrame>
  );
}

// A v9 modal: a centred dialog, for a confirmation or a short decision.
export function Modal({ children, current, drop, name, title }: PanelProps) {
  if (current !== name) return null;
  return (
    <PanelFrame drop={drop} kind="modal" title={title}>
      {children}
    </PanelFrame>
  );
}
