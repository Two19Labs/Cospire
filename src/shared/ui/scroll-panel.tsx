import type { ReactNode } from "react";

import { ScrollPanelIndex } from "./scroll-panel-index";
import type { ScrollPanelIndexEntry } from "./scroll-panel-status";

export type { ScrollPanelIndexEntry } from "./scroll-panel-status";

export interface ScrollPanelProps {
  // The list content. Each element an index entry points at carries the matching `id`.
  children: ReactNode;
  // Fixed top bar (title, summary).
  header?: ReactNode;
  // Fixed bottom bar (buttons, actions).
  actions?: ReactNode;
  // Optional narrow left column; clicking an entry scrolls the element with its
  // `id` into view inside the panel.
  index?: ScrollPanelIndexEntry[];
  // The tallest the panel gets; only the list inside scrolls, and a short list
  // takes only the room it needs. "100%" and a panel with an index keep it fixed.
  height?: string;
  // aria-label of the scrolling region, which is focusable for keyboard users.
  label: string;
}

// A panel whose list scrolls inside itself while its header and actions stay
// fixed. Server component when no `index` is given; the `index` column is a
// client component, so the no-index path stays free of JavaScript.
export function ScrollPanel({ actions, children, header, height = "calc(100vh - 220px)", index, label }: ScrollPanelProps) {
  const fixed = height === "auto" || height === "100%" || Boolean(index?.length);
  return (
    <section className="scroll-panel" style={fixed ? { height } : { maxHeight: height }}>
      {header ? <div className="scroll-panel__header">{header}</div> : null}
      <div className="scroll-panel__body">
        {index?.length ? <ScrollPanelIndex entries={index} label={label} /> : null}
        <div aria-label={label} className="scroll-panel__list" role="region" tabIndex={0}>
          {children}
        </div>
      </div>
      {actions ? <div className="scroll-panel__actions">{actions}</div> : null}
    </section>
  );
}
