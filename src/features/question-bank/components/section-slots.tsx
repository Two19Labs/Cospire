"use client";

import { useState } from "react";

import { Icon } from "@/features/auth/components/icon";
import { SortableList, type SortableItem } from "@/shared/ui";

import { mockFormId } from "../mock-form";

export interface SectionSlot {
  title: string;
  minutes: number | null;
  marks: number | null;
  // Questions in the saved section; null for a mock that is not saved yet.
  questions: number | null;
  setCount?: number;
}

const placeholders = ["Quantitative Aptitude", "Logical Reasoning"];

// The sections of a mock, as v9 draws them: a row each with a drag handle, and
// "Add section" under the last. Each row keeps its slot's field names wherever
// it is dragged, so the questions filed under "Section 3" go with it; the order
// itself posts as `sectionOrder`, and the one Save writes it. Slots nobody has
// opened are not rendered and post nothing, which the save reads as blank.
// Whether the minutes show follows the timing choice (the stylesheet reads the
// checked radio); hidden minutes still post and the save ignores them.
export function SectionSlots({ formId = mockFormId, initial, slots }: { formId?: string; initial: number; slots: SectionSlot[] }) {
  const [order, setOrder] = useState(() => Array.from({ length: Math.min(Math.max(initial, 1), slots.length) }, (_, index) => index));
  const items: SortableItem[] = order.map((index) => {
    const slot = slots[index];
    return {
      id: index,
      label: slot.title || `Section ${index + 1}`,
      node: (
        <div className="row mock-slot grow">
          <span aria-hidden="true" className="mock-slot__n">{index + 1}</span>
          <input aria-label={`Section ${index + 1} title`} className="input mock-slot__title" defaultValue={slot.title} form={formId} name={`sectionTitle_${index}`} placeholder={placeholders[index] ?? "Optional"} />
          <input aria-label={`Section ${index + 1} minutes`} className="input mock-slot__minutes" defaultValue={slot.minutes ?? ""} form={formId} name={`sectionDuration_${index}`} placeholder="Minutes" type="number" />
          <input aria-label={`Section ${index + 1} marks per correct answer`} className="input mock-slot__marks" defaultValue={slot.marks ?? ""} form={formId} max={100} min={0.01} name={`sectionMarks_${index}`} placeholder="Marks (optional)" step="0.01" type="number" />
          {slot.questions !== null && slot.title ? <span className="pill muted">{slot.questions} question{slot.questions === 1 ? "" : "s"}{slot.setCount ? ` (${slot.setCount} DI set${slot.setCount === 1 ? "" : "s"})` : ""}</span> : null}
        </div>
      ),
    };
  });
  return (
    <div className="mock-slots">
      <input form={formId} name="sectionOrder" type="hidden" value={order.join(",")} />
      {/* Nothing to save here: the order is held on the page until the one Save. */}
      <SortableList action={async (ids) => { setOrder(ids); return true; }} items={items} label="Sections of this mock" />
      <button className="button button--ghost button--compact mock-slots__add" disabled={order.length >= slots.length} onClick={() => setOrder([...order, order.length])} type="button">
        <Icon name="plus" />
        Add section
      </button>
    </div>
  );
}
