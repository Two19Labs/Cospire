"use client";

import { useRef } from "react";

import styles from "./question-strip.module.css";

export type QuestionStripStatus = "needs" | "done" | "out" | "plain";

export interface QuestionStripItem {
  key: string | number;
  label: string;
  status: QuestionStripStatus;
  current?: boolean;
  // Squares sharing a set key (a DI passage and its questions) are boxed together.
  set?: string;
  draggable?: boolean;
}

export interface QuestionStripGroup {
  section: string;
  items: QuestionStripItem[];
}

export interface QuestionStripProps {
  groups: QuestionStripGroup[];
  layout?: "bar" | "sidebar";
  onSelect: (key: string | number) => void;
  legend?: { label: string; status: QuestionStripStatus }[];
  // Given, draggable squares can be dropped on another; the caller decides
  // whether that move is allowed. A keyboard route is the caller's to offer.
  onReorder?: (key: string | number, onto: string | number) => void;
}

const statusClass: Record<QuestionStripStatus, string> = {
  done: styles.done,
  needs: styles.needs,
  out: styles.out,
  plain: styles.plain,
};

const swatchClass: Record<QuestionStripStatus, string> = {
  done: styles.swatchDone,
  needs: styles.swatchNeeds,
  out: styles.swatchOut,
  plain: styles.swatchPlain,
};

const defaultStatusLabel: Record<QuestionStripStatus, string> = {
  done: "Done",
  needs: "Needs you",
  out: "Left out",
  plain: "",
};

// Numbered squares grouped per section, with a status dot, the open square
// filled navy, and an optional legend on the right.
export function QuestionStrip({ groups, layout = "bar", legend, onReorder, onSelect }: QuestionStripProps) {
  const dragged = useRef<string | number | null>(null);
  const shown = groups.filter((group) => group.items.length > 0);
  const legendLabels = new Map<QuestionStripStatus, string>();
  for (const entry of legend ?? []) legendLabels.set(entry.status, entry.label);

  return (
    <nav aria-label="Questions" className={layout === "sidebar" ? `${styles.strip} ${styles.sidebar}` : styles.strip}>
      {shown.map((group, index) => {
        const square = (item: QuestionStripItem) => {
          const status = legendLabels.get(item.status) ?? defaultStatusLabel[item.status];
          const name = status ? `${item.label}, ${status}` : item.label;
          return (
            <button
              aria-current={item.current ? "true" : undefined}
              aria-label={name}
              className={`${styles.square} ${statusClass[item.status]} ${item.current ? styles.current : ""}`}
              draggable={onReorder !== undefined && item.draggable}
              key={item.key}
              onClick={() => onSelect(item.key)}
              onDragEnd={() => {
                dragged.current = null;
              }}
              onDragOver={(event) => {
                if (dragged.current !== null) event.preventDefault();
              }}
              onDragStart={(event) => {
                dragged.current = item.key;
                // Firefox will not start a drag without some data.
                event.dataTransfer.setData("text/plain", String(item.key));
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (dragged.current !== null) onReorder?.(dragged.current, item.key);
                dragged.current = null;
              }}
              title={name}
              type="button"
            >
              {item.label}
            </button>
          );
        };
        // Consecutive squares of one set run into a single box.
        const runs: QuestionStripItem[][] = [];
        for (const item of group.items) {
          const last = runs.at(-1);
          if (last && item.set !== undefined && last[0].set === item.set) last.push(item);
          else runs.push([item]);
        }
        const needs = group.items.filter((item) => item.status === "needs").length;
        return (
          <div className={styles.group} key={`${group.section}-${index}`}>
            <span className={styles.section}>
              {group.section}
              {needs > 0 ? <small className={styles.needsCount}>{needs} need you</small> : null}
            </span>
            <div className={styles.squares}>
              {runs.map((run) => (run[0].set === undefined ? run.map(square) : (
                <span className={styles.set} key={`set-${run[0].key}`}>{run.map(square)}</span>
              )))}
            </div>
          </div>
        );
      })}
      {legend && legend.length > 0 ? (
        <div className={styles.legend}>
          {legend.map((entry) => (
            <span className={styles.legendItem} key={`${entry.status}-${entry.label}`}>
              <i aria-hidden="true" className={`${styles.swatch} ${swatchClass[entry.status]}`} />
              {entry.label}
            </span>
          ))}
        </div>
      ) : null}
    </nav>
  );
}
