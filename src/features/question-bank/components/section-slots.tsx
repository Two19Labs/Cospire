"use client";

import { useState } from "react";

import { Icon } from "@/features/auth/components/icon";

import { maxMockSections, mockFormId } from "../mock-form";

export interface SectionSlot {
  title: string;
  minutes: number | null;
  marks: number | null;
  // Questions in the saved section; null for a mock that is not saved yet.
  questions: number | null;
}

const placeholders = ["QA", "LR"];

// The sections of a mock, as v9 draws them: a row each, with "Add section" under
// the last. All ten slots are always in the page, because the save reads the
// slot numbers; a slot nobody has opened is hidden and posts blank, which the
// save drops. Whether the minutes show follows the timing choice (the
// stylesheet reads the checked radio), and the minutes of a hidden field still
// post, as the save ignores them under one timer.
export function SectionSlots({ initial, slots }: { initial: number; slots: SectionSlot[] }) {
  const [shown, setShown] = useState(Math.min(Math.max(initial, 1), maxMockSections));
  return (
    <div className="mock-slots">
      {slots.map((slot, index) => (
        <div className="row mock-slot" hidden={index >= shown} key={index}>
          <span aria-hidden="true" className="mock-slot__n">{index + 1}</span>
          <input aria-label={`Section ${index + 1} title`} className="input mock-slot__title" defaultValue={slot.title} form={mockFormId} name={`sectionTitle_${index}`} placeholder={placeholders[index] ?? "Optional"} />
          <input aria-label={`Section ${index + 1} minutes`} className="input mock-slot__minutes" defaultValue={slot.minutes ?? ""} form={mockFormId} max={1440} min={1} name={`sectionDuration_${index}`} placeholder="Minutes" type="number" />
          <input aria-label={`Section ${index + 1} marks per correct answer`} className="input mock-slot__marks" defaultValue={slot.marks ?? ""} form={mockFormId} max={100} min={0.01} name={`sectionMarks_${index}`} placeholder="Marks (optional)" step="0.01" type="number" />
          {slot.questions !== null && slot.title ? <span className="pill muted">{slot.questions} question{slot.questions === 1 ? "" : "s"}</span> : null}
        </div>
      ))}
      <button className="button button--ghost button--compact mock-slots__add" disabled={shown >= maxMockSections} onClick={() => setShown(shown + 1)} type="button">
        <Icon name="plus" />
        Add section
      </button>
    </div>
  );
}
