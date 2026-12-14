"use client";

import { useState } from "react";

import { Icon } from "@/features/auth/components/icon";

import { maxMockSections, mockFormId } from "../mock-form";

export interface PickerRow {
  id: number;
  // `Q00042`.
  ref: string;
  title: string;
  // The line under the title: section, topic, difficulty and marks.
  meta: string;
  // The bank section it belongs to, for the filter chips.
  section: string;
  selected: boolean;
  // Cannot be ticked: archived, or a DI set with nothing in it, and not in the mock.
  locked: boolean;
  // The mock's section slot it is in (0-based).
  slot: number;
}

export interface PickerGroup {
  heading?: string;
  hint?: string;
  rows: PickerRow[];
  empty?: string;
}

// Step 3 of the builder (v9): a search box, one chip per bank section, and a
// checkbox row per question. The filter only hides rows. A hidden row is still
// in the page and still posts, so a ticked question never drops out of the save
// because a search happened to hide it. It filters what is on this page of the
// bank, not the whole bank.
export function QuestionPicker({ groups }: { groups: PickerGroup[] }) {
  const [text, setText] = useState("");
  const [chip, setChip] = useState<string | null>(null);
  const rows = groups.flatMap((group) => group.rows);
  const sections = [...new Set(rows.map((row) => row.section))];
  const needle = text.trim().toLowerCase();
  const shows = (row: PickerRow) => (chip === null || row.section === chip) && (needle === "" || `${row.ref} ${row.title} ${row.meta}`.toLowerCase().includes(needle));
  const nothingMatches = rows.length > 0 && !rows.some(shows);

  return (
    <div className="mock-picker">
      <div className="mock-bar">
        <label className="mock-search">
          <Icon name="search" />
          <input aria-label="Search these questions" onChange={(event) => setText(event.target.value)} placeholder="Search these questions" type="search" value={text} />
        </label>
        {sections.length > 1 ? (
          <div className="chips">
            <button aria-pressed={chip === null} className={chip === null ? "on" : undefined} onClick={() => setChip(null)} type="button">All</button>
            {sections.map((section) => (
              <button aria-pressed={chip === section} className={chip === section ? "on" : undefined} key={section} onClick={() => setChip(section)} type="button">{section}</button>
            ))}
          </div>
        ) : null}
      </div>
      {groups.map((group, index) => (
        <div className="mock-group" key={index}>
          {group.heading ? <h3 className="mock-group__title">{group.heading}</h3> : null}
          {group.hint ? <p className="field__hint">{group.hint}</p> : null}
          {group.rows.length === 0 && group.empty ? <p className="panel-empty">{group.empty}</p> : null}
          {group.rows.map((row) => (
            <label className="mock-opt mock-q" hidden={!shows(row)} key={row.id}>
              <input defaultChecked={row.selected} disabled={row.locked} form={mockFormId} name="questionId" type="checkbox" value={row.id} />
              <span className="mock-q__text">
                <b>{row.title}</b>
                <span className="mock-q__meta">{row.meta}</span>
              </span>
              <select aria-label={`Section for ${row.ref}`} className="input input--compact mock-q__section" defaultValue={row.slot} form={mockFormId} name={`questionSection_${row.id}`}>
                {Array.from({ length: maxMockSections }, (_, slot) => (
                  <option key={slot} value={slot}>Section {slot + 1}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
      ))}
      {nothingMatches ? <p className="panel-empty">No question on this page matches.</p> : null}
    </div>
  );
}
