import type { CSSProperties } from "react";

// How far through a course a student is: v9's progress bar with the figure
// beside it, and the count said in words underneath. The bar is decoration to a
// screen reader; the words carry the figure. Drawn by `.pbar` in student.css.
export function ProgressMeter({ complete, percent, total }: { complete: number; percent: number; total: number }) {
  return (
    <div>
      <div className="pbar">
        <span aria-hidden="true" className={`bar${total > 0 && complete === total ? " done" : ""}`}>
          {/* The value is data, not design. */}
          <i style={{ width: `${percent}%` } as CSSProperties} />
        </span>
        <b>{percent}%</b>
      </div>
      <p className="xs muted meter-note">
        {total === 0 ? "Nothing added yet" : `${complete} of ${total} ${total === 1 ? "item" : "items"} complete`}
      </p>
    </div>
  );
}
