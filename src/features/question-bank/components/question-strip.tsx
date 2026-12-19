"use client";

import { Fragment } from "react";

import styles from "./question-strip.module.css";

export type QuestionStripStatus = "needs" | "done" | "out" | "plain";

export interface QuestionStripItem {
  key: string | number;
  label: string;
  status: QuestionStripStatus;
  current?: boolean;
}

export interface QuestionStripGroup {
  section: string;
  items: QuestionStripItem[];
}

export interface QuestionStripProps {
  groups: QuestionStripGroup[];
  onSelect: (key: string | number) => void;
  legend?: { label: string; status: QuestionStripStatus }[];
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
export function QuestionStrip({ groups, legend, onSelect }: QuestionStripProps) {
  const shown = groups.filter((group) => group.items.length > 0);
  const legendLabels = new Map<QuestionStripStatus, string>();
  for (const entry of legend ?? []) legendLabels.set(entry.status, entry.label);

  return (
    <nav aria-label="Questions" className={styles.strip}>
      {shown.map((group, index) => (
        <Fragment key={`${group.section}-${index}`}>
          {index > 0 ? <span aria-hidden="true" className={styles.separator} /> : null}
          <div className={styles.group}>
            <span className={styles.section}>{group.section}</span>
            <div className={styles.squares}>
              {group.items.map((item) => {
                const status = legendLabels.get(item.status) ?? defaultStatusLabel[item.status];
                const name = status ? `${item.label}, ${status}` : item.label;
                return (
                  <button
                    aria-current={item.current ? "true" : undefined}
                    aria-label={name}
                    className={`${styles.square} ${statusClass[item.status]} ${item.current ? styles.current : ""}`}
                    key={item.key}
                    onClick={() => onSelect(item.key)}
                    title={name}
                    type="button"
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </Fragment>
      ))}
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
