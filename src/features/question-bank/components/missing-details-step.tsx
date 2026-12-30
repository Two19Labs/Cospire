"use client";

import { useState } from "react";

import { sectionName as displayName } from "@/features/test-engine/paper";
import { Button } from "@/shared/ui";

import { changeFilled, nameKey, type PaperData } from "../paper-import";
import { newSectionValue } from "../question-form";
import { closestName } from "../topic-names";
import styles from "./paper-review.module.css";

// What the paper did not state, already filled in (marks: 1) and shown here to
// be changed: at the top of Check, and again on Publish before the one action.

export function MissingDetailsStrip({ data, onChange }: { data: PaperData; onChange: (data: PaperData) => void }) {
  const [naming, setNaming] = useState(false);
  const { filled } = data;
  if (!filled?.marks && !filled?.section && !filled?.unknown?.length) return null;
  const bank = data.sections.map((section) => section.name);
  const inBank = (name: string) => bank.some((entry) => nameKey(entry) === nameKey(name));
  const count = (at: number[]) => `${at.length} ${at.length === 1 ? "question" : "questions"}`;

  return (
    <section aria-label="Not in the paper" className={styles.filled}>
      <strong>Not in the paper:</strong>
      {filled.marks ? (
        <label>
          Marks each ({count(filled.marks.at)})
          <input
            className="input"
            max={100}
            min={0.01}
            onChange={(event) => onChange(changeFilled(data, { marks: event.target.value }))}
            step="0.01"
            type="number"
            value={filled.marks.value}
          />
        </label>
      ) : null}
      {filled.section ? (
        <label>
          Section for {count(filled.section.at)} with none
          {bank.length > 0 && !naming ? (
            <select
              className="input"
              onChange={(event) => {
                const isNew = event.target.value === newSectionValue;
                setNaming(isNew);
                onChange(changeFilled(data, { section: isNew ? "" : event.target.value }));
              }}
              value={filled.section.value}
            >
              {filled.section.value === "" ? <option disabled value="">Choose a section</option> : null}
              {(filled.section.value === "" || inBank(filled.section.value) ? bank : [filled.section.value, ...bank]).map((name) => (
                <option key={name} value={name}>{displayName(name)}</option>
              ))}
              <option value={newSectionValue}>New section…</option>
            </select>
          ) : (
            <input
              autoFocus={naming}
              className="input"
              maxLength={60}
              onChange={(event) => onChange(changeFilled(data, { section: event.target.value }))}
              placeholder="New section name"
              value={filled.section.value}
            />
          )}
        </label>
      ) : null}
      {filled.unknown?.map((entry) => {
        const closest = entry.under ? null : closestName(entry.name, bank);
        return (
          <span className={styles.newName} key={entry.name}>
            <label>
              “{entry.name}” is a new section
              <select className="input" onChange={(event) => onChange(changeFilled(data, { under: event.target.value, unknown: entry.name }))} value={entry.under}>
                <option value="">Create “{entry.name}”</option>
                {bank.map((name) => <option key={name} value={name}>File under {displayName(name)}</option>)}
              </select>
            </label>
            {closest ? (
              <Button onClick={() => onChange(changeFilled(data, { under: closest, unknown: entry.name }))} variant="secondary">
                Use {displayName(closest)}?
              </Button>
            ) : null}
          </span>
        );
      })}
    </section>
  );
}
