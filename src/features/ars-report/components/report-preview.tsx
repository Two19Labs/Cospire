"use client";

import { useEffect, useState } from "react";

import { previewTotal, type PreviewPart } from "../preview-total";

// v9's "What <student> will see": the total, the level and one bar per part.
// v9 redraws it as the mentor types, so this does too: each part's score and
// readiness inputs carry `data-part` and `data-field`, and one listener on the
// document folds what they say into the preview. What is saved still goes
// through each part's own form; this only draws.
export function ReportPreview({ first, level, parts }: { first: string; level: string | null; parts: PreviewPart[] }) {
  const [live, setLive] = useState(parts);

  useEffect(() => {
    function onInput(event: Event) {
      const target = event.target;
      if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
      const { field, part } = target.dataset;
      if (!part || (field !== "score" && field !== "tag")) return;
      const id = Number(part);
      const typed = Number(target.value);
      setLive((current) =>
        current.map((item) => {
          if (item.id !== id) return item;
          if (field === "tag") return { ...item, tag: target.value === "" ? null : target.value };
          return { ...item, score: target.value === "" || !Number.isFinite(typed) ? null : typed };
        }),
      );
    }
    document.addEventListener("input", onInput);
    return () => document.removeEventListener("input", onInput);
  }, []);

  const total = previewTotal(live.map((item) => ({ score: item.score, weight: item.weight })));
  return (
    <aside className="mx-editor__preview">
      <p className="k">What {first} will see</p>
      <div className="card">
        <div className="mx-editor__score">
          <p className="num">{total ?? "—"}</p>
          <div>
            <p className="muted">out of 100</p>
            {level ? <span className="pill moss">{level}</span> : null}
          </div>
        </div>
        <div className="mx-editor__bars">
          {live.map((item) => (
            <div className="row" key={item.id}>
              <span className="mx-editor__name">{item.title}</span>
              <span className="bar"><i style={{ width: `${Math.max(0, Math.min(10, item.score ?? 0)) * 10}%` }} /></span>
              <b>{item.score ?? "—"}</b>
              {item.tag ? <span className="pill">{item.tag}</span> : null}
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
