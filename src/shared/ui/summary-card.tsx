import type { ReactNode } from "react";

import { PanelLink } from "./panel-link";

export interface SummaryCardProps {
  title: string;
  // Drawn in a tinted square beside the title.
  icon?: ReactNode;
  lines: ReactNode[];
  warning?: ReactNode;
  headingLevel?: 2 | 3;
  edit?: {
    panel: string;
    extra?: Record<string, string | number>;
    kind?: "drawer" | "modal" | "work";
    label?: string;
    // The opened layer's own title, shown at once so the heading does not jump
    // when the server answers (D7). Defaults to the card title.
    panelTitle?: string;
  };
}

export function SummaryCard({ title, icon, lines, warning, headingLevel, edit }: SummaryCardProps) {
  const visibleLines = lines.filter(
    (line) => line !== null && line !== undefined && typeof line !== "boolean",
  );
  const heading =
    headingLevel === 3 ? (
      <h3 className="summary-card__title">{title}</h3>
    ) : (
      <h2 className="summary-card__title">{title}</h2>
    );

  return (
    <section className="card summary-card">
      {icon ? <span aria-hidden="true" className="summary-card__icon">{icon}</span> : null}
      <div className="summary-card__text">
        {heading}
        <div className="summary-card__lines">
          {visibleLines.map((line, index) => (
            <div
              className={
                index === 0
                  ? "summary-card__line summary-card__line--first"
                  : "summary-card__line"
              }
              key={index}
            >
              {line}
            </div>
          ))}
        </div>
        {warning ? <div className="summary-card__warning">{warning}</div> : null}
      </div>
      {edit ? (
        <PanelLink
          className="button button--secondary button--compact"
          extra={edit.extra}
          kind={edit.kind}
          name={edit.panel}
          title={edit.panelTitle ?? title}
        >
          {edit.label ?? "Edit"}
          <span className="visually-hidden"> {title}</span>
        </PanelLink>
      ) : null}
    </section>
  );
}

export function SummaryCardGrid({ children }: { children: ReactNode }) {
  return <div className="summary-card-grid">{children}</div>;
}
