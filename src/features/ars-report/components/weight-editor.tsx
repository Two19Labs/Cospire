  "use client";
  
  import { useState } from "react";
  
  import type { TemplateComponent } from "../queries/get-template";
  
  // v9 a-template: one slider per component, its live percentage, and a running
  // total beside the card. The form itself is the server's; this only keeps the
  // figures in step as a slider moves, and is a plain set of range inputs (that
  // still post natively) without JavaScript.
  
  function summaryOf(component: TemplateComponent): string {
    if (component.metricNames.length > 0) {
      return `${component.metricLabel}: ${component.metricNames.join(", ")}`;
    }
    const blocks = [
      component.usesStrengths ? "Strengths" : null,
      component.usesDevelopmentAreas ? "Development areas" : null,
      component.usesActionPlan ? "Action plan" : null,
    ].filter((block): block is string => block !== null);
    return blocks.length > 0 ? blocks.join(", ") : "No sub-parts";
  }
  
  function round(value: number): number {
    return Math.round(value * 100) / 100;
  }
  
  export function WeightEditor({ components }: { components: TemplateComponent[] }) {
    const [weights, setWeights] = useState<number[]>(() =>
      components.map((component) => component.weightagePct),
  );
  const total = round(weights.reduce((sum, weight) => sum + weight, 0));
  const message =
    total === 100
      ? "Ready to use"
      : total > 100
        ? `Over by ${round(total - 100)}`
        : `${round(100 - total)} left to assign`;

  return (
    <div className="admin-template__layout">
      <div className="card flush">
        {components.map((component, index) => {
          // A stored weight may have decimals (numeric(5,2)); a whole-number step would round it on load.
          const step = Number.isInteger(component.weightagePct) ? 1 : 0.01;
          return (
            <div className="row admin-template__weight" key={component.id}>
              <div className="admin-template__weight-label">
                <span className="t">{component.title}</span>
                <span className="s">{summaryOf(component)}</span>
              </div>
              <input
                aria-label={`${component.title} weight`}
                className="admin-template__range"
                value={weights[index] ?? component.weightagePct}
                max={100}
                min={step}
                name={`weightage-${component.id}`}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setWeights((previous) => previous.map((weight, at) => (at === index ? next : weight)));
                }}
                step={step}
                type="range"
              />
              <b className="num admin-template__percent">{round(weights[index] ?? 0)}%</b>
            </div>
          );
        })}
      </div>
      <div className="card admin-template__total">
        <p className="k">Total</p>
        <p className="num">{total}%</p>
        <p aria-live="polite" className={total === 100 ? "admin-template__ready" : "admin-template__left"}>{message}</p>
      </div>
    </div>
  );
}
