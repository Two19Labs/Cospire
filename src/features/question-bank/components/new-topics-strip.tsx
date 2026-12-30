"use client";

import { useRef } from "react";

import { sectionName as displayName } from "@/features/test-engine/paper";
import { Button } from "@/shared/ui";

import type { PaperData } from "../paper-import";
import { newTopics, withTopic } from "../topic-names";
import styles from "./paper-review.module.css";

// The paper's topics the bank does not have yet, on Check: take the closest
// existing name, pick another, or keep the new one on purpose.
export function NewTopicsStrip({ data, onChange }: { data: PaperData; onChange: (data: PaperData) => void }) {
  const strip = useRef<HTMLElement>(null);
  const found = newTopics(data);
  if (found.length === 0) return null;

  // The row that was answered goes away: keep the keyboard on the strip.
  function answer(next: PaperData) {
    strip.current?.focus();
    onChange(next);
  }

  return (
    <details className={styles.newTopics}>
      <summary ref={strip}>
        {found.length === 1 ? "1 topic is" : `${found.length} topics are`} new to the bank
      </summary>
      {found.map((entry) => (
        <span className={styles.newName} key={entry.key}>
          <span>
            “{entry.topic}” is new{entry.section ? ` in ${displayName(entry.section)}` : ""}{entry.questions > 0 ? ` (${entry.questions})` : ""}.
          </span>
          {entry.closest ? (
            <Button onClick={() => answer(withTopic(data, entry, entry.closest!))} variant="secondary">
              Use {displayName(entry.closest)}?
            </Button>
          ) : null}
          {entry.existing.length > 0 ? (
            <select
              aria-label={`Use an existing topic instead of ${entry.topic}`}
              className="input"
              onChange={(event) => answer(withTopic(data, entry, event.target.value))}
              value=""
            >
              <option value="">Or an existing topic</option>
              {entry.existing.map((name) => <option key={name} value={name}>{displayName(name)}</option>)}
            </select>
          ) : null}
          <Button onClick={() => answer({ ...data, keptTopics: [...(data.keptTopics ?? []), entry.key] })} variant="ghost">
            Keep as new
          </Button>
        </span>
      ))}
    </details>
  );
}
