import type { ReactNode } from "react";

import { PanelLink } from "./panel-link";

export interface SummaryCardProps {
  title: string;
  lines: ReactNode[];
  warning?: ReactNode;
  edit?: {
    panel: string;
    extra?: Record<string, string | number>;
    kind?: "drawer" | "modal" | "work";
    label?: string;
  };
}

export function SummaryCard({ title, lines, warning, edit }: SummaryCardProps) {
  return (
    <section className="card summary-card">
      <div>
        <h3 className="summary-card__title">{title}</h3>
        <div className="summary-card__lines">
          {lines.map((line, index) => (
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
        <div>
          <PanelLink
            className="button button--ghost button--compact"
            extra={edit.extra}
            kind={edit.kind === "work" ? "modal" : edit.kind}
            name={edit.panel}
            title={title}
          >
            {edit.label ?? "Edit"}
            <span className="visually-hidden"> {title}</span>{" "}
            <span aria-hidden="true">→</span>
          </PanelLink>
        </div>
      ) : null}
    </section>
  );
}

export function SummaryCardGrid({ children }: { children: ReactNode }) {
  return <div className="summary-card-grid">{children}</div>;
}
