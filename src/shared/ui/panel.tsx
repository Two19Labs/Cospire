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

interface WorkPopupProps extends PanelProps {
  // A step bar shown under the title; the body scrolls inside the popup.
  steps?: ReactNode;
}

// A v9 work popup: a large, centred surface for a multi-step workflow. It is
// about 90vw x 90vh, the scrim is dimmed and blurred, the body scrolls inside
// and any footer bar stays put. Same URL rule as Panel and Modal.
export function WorkPopup({ children, current, drop, name, steps, title }: WorkPopupProps) {
  if (current !== name) return null;
  return (
    <PanelFrame drop={drop} kind="work" steps={steps} title={title}>
      {children}
    </PanelFrame>
  );
}
