"use client";

import { useRouter } from "next/navigation";
import { Fragment, useRef, useState, useTransition } from "react";

import { ScrollPanel } from "@/shared/ui";

import { Icon } from "@/features/auth/components/icon";

import { formatPicks, maxMockSections, mockFormId, pickerHref } from "../mock-form";

export interface PickerRow {
  id: number;
  // `Q00042`.
  ref: string;
  title: string;
  // The line under the title: section, topic, difficulty and marks.
  meta: string;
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

export interface PickerBank {
  // The page URL without a query: `/admin/mocks/new` or `/admin/mocks/12`.
  base: string;
  // An existing mock opens the bank with `?add=1`.
  adding: boolean;
  panel?: string;
  search: string;
  sectionId: number | null;
  sections: Array<{ id: number; name: string }>;
  page: number;
  pageCount: number;
}

// Step 3 of the builder (v9): a search box, one chip per bank section, and a
// checkbox row per question. Search, chips and pages ask the server for the
// whole bank through the URL (`q`, `section`, `page`). What is ticked rides
// along as `pick`, read off the page at the moment of leaving it, so a ticked
// question the next page does not list comes back ticked in its own group and
// still posts on Save. The navigation stays on this page, so the other steps'
// unsaved fields are kept too.
export function QuestionPicker({ bank, groups, sectionTitles }: { bank: PickerBank | null; groups: PickerGroup[]; sectionTitles?: string[] }) {
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
  const [text, setText] = useState(bank?.search ?? "");
  const [pending, startTransition] = useTransition();

  function href(state: { search: string; sectionId: number | null; page: number }): string {
    if (!bank) return "";
    const picks: Array<[number, number]> = [];
    root.current?.querySelectorAll<HTMLInputElement>('input[name="questionId"]:checked').forEach((box) => {
      const slot = root.current?.querySelector<HTMLSelectElement>(`select[name="questionSection_${box.value}"]`)?.value;
      picks.push([Number(box.value), Number(slot ?? 0)]);
    });
    return pickerHref(bank.base, { adding: bank.adding, panel: bank.panel, ...state, picks: formatPicks(picks) });
  }
  function go(event: { preventDefault(): void }, state: { search: string; sectionId: number | null; page: number }) {
    event.preventDefault();
    const next = href(state);
    startTransition(() => router.push(next, { scroll: false }));
  }
  // A real link for a new tab or no script; a click carries the ticks.
  function link(label: string, state: { search: string; sectionId: number | null; page: number }, props: { className?: string; "aria-current"?: boolean } = {}) {
    if (!bank) return null;
    const plain = pickerHref(bank.base, { adding: bank.adding, panel: bank.panel, ...state });
    return <a {...props} href={plain} onClick={(event) => { if (!event.metaKey && !event.ctrlKey && !event.shiftKey && event.button === 0) go(event, state); }}>{label}</a>;
  }

  return (
    <div aria-busy={pending} className="mock-picker" ref={root}>
      {bank ? (
        <div className="mock-bar">
          <form action={bank.base} className="mock-search" method="get" onSubmit={(event) => go(event, { search: text.trim(), sectionId: bank.sectionId, page: 1 })} role="search">
            {bank.adding ? <input name="add" type="hidden" value="1" /> : null}
            {bank.sectionId ? <input name="section" type="hidden" value={bank.sectionId} /> : null}
            {bank.panel ? <input name="panel" type="hidden" value={bank.panel} /> : <input name="step" type="hidden" value="questions" />}
            <Icon name="search" />
            <input aria-label="Search the question bank" name="q" onChange={(event) => setText(event.target.value)} placeholder="Search the bank, or an ID like Q00042" type="search" value={text} />
            <button className="button button--ghost button--compact" disabled={pending} type="submit">{pending ? "Searching?" : "Search"}</button>
          </form>
          {bank.sections.length > 0 ? (
            <div className="chips">
              {link("All", { search: bank.search, sectionId: null, page: 1 }, { "aria-current": bank.sectionId === null, className: bank.sectionId === null ? "on" : undefined })}
              {bank.sections.map((section) => (
                <Fragment key={section.id}>{link(section.name, { search: bank.search, sectionId: section.id, page: 1 }, { "aria-current": bank.sectionId === section.id, className: bank.sectionId === section.id ? "on" : undefined })}</Fragment>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
      <ScrollPanel height="min(52vh, 36rem)" label="Question selection">
        {groups.map((group, index) => (
          <div className="mock-group" key={index}>
            {group.heading ? <h3 className="mock-group__title">{group.heading}</h3> : null}
            {group.hint ? <p className="field__hint">{group.hint}</p> : null}
            {group.rows.length === 0 && group.empty ? <p className="panel-empty">{group.empty}</p> : null}
            {group.rows.map((row) => (
              <label className="mock-opt mock-q" key={row.id}>
                <input defaultChecked={row.selected} disabled={row.locked} form={mockFormId} name="questionId" type="checkbox" value={row.id} />
                <span className="mock-q__text">
                  <b>{row.title}</b>
                  <span className="mock-q__meta">{row.meta}</span>
                </span>
                <select aria-label={`Section for ${row.ref}`} className="input input--compact mock-q__section" defaultValue={row.slot} form={mockFormId} name={`questionSection_${row.id}`}>
                  {(sectionTitles ?? Array.from({ length: maxMockSections }, (_, slot) => `Section ${slot + 1}`)).map((title, slot) => (
                    <option key={slot} value={slot}>{title}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        ))}
      </ScrollPanel>
      {bank && bank.pageCount > 1 ? (
        <nav aria-label="Question picker pagination" className="pagination">
          {bank.page > 1 ? link("Previous", { search: bank.search, sectionId: bank.sectionId, page: bank.page - 1 }) : <span>Previous</span>}
          <span>Question page {bank.page} of {bank.pageCount}</span>
          {bank.page < bank.pageCount ? link("Next", { search: bank.search, sectionId: bank.sectionId, page: bank.page + 1 }) : <span>Next</span>}
        </nav>
      ) : null}
    </div>
  );
}
