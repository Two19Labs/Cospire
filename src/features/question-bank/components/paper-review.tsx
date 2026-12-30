"use client";

import { useEffect, useMemo, useState } from "react";

import { QuestionDisplay } from "@/features/test-engine/components/question-display";
import { Button } from "@/shared/ui";
import type { ScrollPanelProps } from "@/shared/ui/scroll-panel";

import {
  currentLabels,
  joinableSet,
  looseFigures,
  moveItem,
  moveToSection,
  nameKey,
  orderedItems,
  paperCheckSummary,
  paperFindings,
  paperFlag,
  paperFlags,
  paperNumberNote,
  placeItem,
  sectionNumber,
  setParent,
  shortLabel,
  updateItem,
  type PaperData,
  type PaperItem,
} from "../paper-import";
import { ImageZoom } from "./image-zoom";
import { OriginalView } from "./original-view";
import besideStyles from "./original-view.module.css";
import { questionTypeLabels } from "../question-input";
import { PaperFix, PaperQuestionForm } from "./paper-fix";
import { QuestionStrip } from "./question-strip";
import styles from "./paper-review.module.css";

// "Look over all" (row 9, D9): every question in the strip, one question at a
// time as a student sees it, with the answer and solution a column beside it on
// wide screens and below it on narrow ones. The left and right arrow keys move
// between questions; Edit opens the existing editor.

const letter = (index: number) => String.fromCharCode(65 + index);

function answerText(item: PaperItem): string {
  const parsed = item.parsed;
  if (!parsed) return "";
  if (parsed.type === "numerical") return parsed.accepted.filter(Boolean).join(", ");
  return parsed.correctOptions.map(letter).join(", ");
}

function ordinal(value: number): string {
  const tens = value % 100;
  if (tens >= 11 && tens <= 13) return `${value}th`;
  return `${value}${["th", "st", "nd", "rd"][value % 10] ?? "th"}`;
}

const isLeftOut = (item: PaperItem) => Boolean(item.skipped) || item.status === "rejected";

type ReviewStatus = "plain" | "done" | "out" | "needs";

function reviewStatus(item: PaperItem, data: PaperData, orgId: number): ReviewStatus {
  if (isLeftOut(item)) return "out";
  if (paperFlag(item, data, orgId)) return "needs";
  if (item.status === "approved" || item.seen) return "done";
  return "plain";
}

function sectionName(item: PaperItem): string {
  return item.parsed?.sectionName.trim().replace(/\s+/g, " ") || "No section";
}

// "Logical Reasoning, Q1 (16th overall)" -> "Q1"; a DI set keeps its own name.
function paperName(item: PaperItem, current: string): string {
  const label = current.trim();
  const section = item.parsed?.sectionName.trim().replace(/\s+/g, " ");
  let name = label;
  if (section && label.toLowerCase().startsWith(`${section.toLowerCase()}, `)) name = label.slice(section.length + 2);
  return name.replace(/\s*\([^)]*overall\)\s*$/i, "").trim() || label;
}

// The square's short label: the question's number inside its section.
function stripLabel(item: PaperItem, current: string): string {
  if (item.parsed?.type === "di_stimulus") return "DI";
  const number = sectionNumber(current);
  return number === null ? "?" : String(number);
}

function metaText(item: PaperItem, current: string): string {
  const parsed = item.parsed;
  // A set's passage is not a question, so it has no place in the count.
  const parts = parsed?.type === "di_stimulus" ? [] : [`${ordinal(Number(shortLabel(current)))} overall`];
  if (!parsed) return parts.join(" · ");
  parts.push(questionTypeLabels[parsed.type]);
  if (parsed.difficulty.trim()) parts.push(parsed.difficulty);
  const marks = parsed.marks.trim();
  if (marks) parts.push(`${marks} ${Number(marks) === 1 ? "mark" : "marks"}`);
  return parts.join(" · ");
}

const legend: Array<{ status: ReviewStatus; label: string }> = [
  { status: "needs", label: "Needs you" },
  { status: "plain", label: "From the paper" },
  { status: "done", label: "Fixed by you" },
  { status: "out", label: "Left out" },
];

// The fixed top of the panel: what was read and what the admin changed.
export function paperReviewPanel(data: PaperData, orgId: number): Pick<ScrollPanelProps, "header" | "index"> {
  const pending = data.items.filter((item) => item.status === "pending_review");
  const left = pending.filter((item) => item.skipped).length;
  const fixed = pending.filter((item) => item.seen && !item.skipped).length;
  const sets = data.items.filter((item) => item.parsed?.type === "di_stimulus").length;
  const questions = data.items.length - sets;
  const check = paperCheckSummary(data);
  const need = paperFlags(data, orgId).length + looseFigures(data).length;
  return {
    header: (
      <p className={`muted ${styles.summary}`}>
        {questions} {questions === 1 ? "question" : "questions"}
        {sets > 0 ? ` in ${sets} ${sets === 1 ? "set" : "sets"}` : ""} · {fixed} fixed by you · {left} left out
        {check ? ` · ${check.matched} of ${check.total} match the paper` : ""} · {need} need you
      </p>
    ),
    index: undefined,
  };
}

// "Moved to question 3 of 15.", for screen readers.
function movedMessage(data: PaperData, position: number): string {
  const item = data.items.find((entry) => entry.position === position);
  if (!item?.parsed) return "";
  const labels = currentLabels(data);
  const section = sectionName(item).toLowerCase();
  const questions = data.items.filter((entry) => entry.parsed && entry.parsed.type !== "di_stimulus" && sectionName(entry).toLowerCase() === section);
  if (item.parsed.type !== "di_stimulus") return `Moved to question ${sectionNumber(labels.get(position) ?? "")} of ${questions.length}.`;
  const first = questions.find((entry) => entry.parsed?.parentPosition === position);
  return first ? `Set moved. It now starts at question ${sectionNumber(labels.get(first.position) ?? "")} of ${questions.length}.` : "Set moved.";
}

// Section, order and set membership of one question (V2 structure).
function StructureControls({ data, item, onChange, onMoved }: { data: PaperData; item: PaperItem; onChange: (data: PaperData) => void; onMoved: (message: string) => void }) {
  const parsed = item.parsed;
  if (!parsed || item.status !== "pending_review" || item.skipped) return null;
  const child = parsed.parentPosition !== null;
  const join = joinableSet(data, item);
  // One choice per section, whatever case or spacing the paper used for it.
  const byKey = new Map<string, string>();
  for (const name of [...data.sections.map((section) => section.name), ...data.newSections, ...data.items.map((entry) => entry.parsed?.sectionName.trim() ?? "")]) {
    if (name && !byKey.has(nameKey(name))) byKey.set(nameKey(name), name);
  }
  const names = [...byKey.values()];
  const move = (next: PaperData) => {
    if (next === data) return;
    onChange(next);
    onMoved(movedMessage(next, item.position));
  };
  const up = moveItem(data, item.position, -1);
  const down = moveItem(data, item.position, 1);
  return (
    <div aria-label="Structure" className={styles.structure} role="group">
      {child ? null : (
        <>
          <label>
            Section{" "}
            <select onChange={(event) => move(moveToSection(data, item.position, event.target.value))} value={byKey.get(nameKey(parsed.sectionName)) ?? ""}>
              {names.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
          <Button aria-disabled={up === data} onClick={() => move(up)} variant="ghost">Move up</Button>
          <Button aria-disabled={down === data} onClick={() => move(down)} variant="ghost">Move down</Button>
        </>
      )}
      {child ? <Button onClick={() => onChange(setParent(data, item.position, null))} variant="ghost">Remove from set</Button> : null}
      {join !== null ? <Button onClick={() => onChange(setParent(data, item.position, join))} variant="ghost">Add to the set above</Button> : null}
    </div>
  );
}

function ItemView({ data, item, onEdit, onChange, onMoved }: { data: PaperData; item: PaperItem; onChange: (data: PaperData) => void; onEdit: () => void; onMoved: (message: string) => void }) {
  const parsed = item.parsed;
  const out = isLeftOut(item);
  if (!parsed) return <p className="muted">This entry could not be read as a question, so it is not imported.</p>;
  const parent = parsed.parentPosition === null ? undefined : data.items.find((entry) => entry.position === parsed.parentPosition)?.parsed;
  const urls = (paths: string[]) => (paths ?? []).map((path) => data.imageUrls[path]).filter((url): url is string => Boolean(url));
  const options = parsed.options.flatMap((text, index) => (text.trim() ? [{ id: letter(index), text }] : []));
  const answer = answerText(item);
  const notes = [...parsed.notes, ...paperFindings(item, data).filter((finding) => finding.level === "note").map((finding) => finding.text)];
  const display = (
    <QuestionDisplay
      body={parsed.body}
      imageUrls={urls(parsed.images)}
      options={options}
      passage={parent ? { body: parent.body, imageUrls: urls(parent.images) } : null}
      type={parsed.type}
    />
  );

  return (
    <div className={styles.questionGrid}>
      <div className={styles.questionCol}>
        <div className={`${styles.stage} ${out ? styles.left : ""}`}>
          {parent ? <div className={styles.split}>{display}</div> : display}
        </div>
        {notes.length > 0 ? (
          <ul className={`muted ${styles.notes}`}>
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        ) : null}
        {item.status === "pending_review" || item.status === "rejected" ? (
          <div className={styles.itemActions}>
            {item.status === "pending_review" && !item.skipped ? (
              <Button onClick={onEdit} variant="secondary">
                Edit
              </Button>
            ) : null}
            {item.status === "pending_review" ? (
              <Button onClick={() => onChange(updateItem(data, item.position, { skipped: !item.skipped }))} variant="ghost">
                {item.skipped ? "Put it back" : "Leave it out"}
              </Button>
            ) : null}
          </div>
        ) : null}
        <StructureControls data={data} item={item} onChange={onChange} onMoved={onMoved} />
      </div>
      {parsed.type === "di_stimulus" ? null : (
        <aside aria-label="Answer and solution, admin only" className={styles.admin}>
          <p className={styles.adminLabel}>
            Answer <span className="muted">· admin only</span>
          </p>
          <p className={styles.keyText}>{answer || "Not set"}</p>
          {parsed.solution ? <p className={styles.keyText}>{parsed.solution}</p> : null}
          {urls(parsed.solutionImages).map((url) => (
            // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not optimisable
            <img alt="" className={styles.solutionImage} key={url} src={url} />
          ))}
        </aside>
      )}
    </div>
  );
}

export function PaperReview({ data, onChange, onQuestion, orgId, start }: {
  data: PaperData;
  onChange: (data: PaperData) => void;
  // Told which question is on screen; `start` is the one to open on.
  onQuestion?: (position: number) => void;
  orgId: number;
  start?: number;
}) {
  const items = useMemo(() => orderedItems(data), [data]);
  const [sourceOpen, setSourceOpen] = useState(true);
  const [selected, setSelected] = useState<number | null>(() => data.focus ?? start ?? items[0]?.position ?? null);
  useEffect(() => {
    if (selected !== null) onQuestion?.(selected);
  }, [selected, onQuestion]);
  const [editing, setEditing] = useState<number | null>(null);
  const [issuesOnly, setIssuesOnly] = useState(false);
  const [moved, setMoved] = useState("");
  const labels = useMemo(() => currentLabels(data), [data]);
  const index = items.findIndex((item) => item.position === selected);
  const current = index >= 0 ? items[index] : items[0] ?? null;

  const groups = useMemo(() => {
    // One group per run of a section; a set's passage chip ("DI") sits
    // inline before its questions.
    const result: Array<{ key: string; section: string; items: Array<{ key: number; label: string; set?: string; status: ReviewStatus; draggable?: boolean }> }> = [];
    for (const item of items) {
      const parent = item.parsed?.type === "di_stimulus" ? item : items.find((entry) => entry.position === item.parsed?.parentPosition);
      const key = `section-${nameKey(sectionName(parent ?? item))}`;
      // Consecutive runs only, so the strip keeps the paper's order.
      let group = result.at(-1)?.key === key ? result.at(-1) : undefined;
      if (!group) {
        group = { key, section: sectionName(parent ?? item), items: [] };
        result.push(group);
      }
      group.items.push({
        key: item.position,
        label: stripLabel(item, labels.get(item.position) ?? item.label),
        set: parent ? `set-${parent.position}` : undefined,
        status: reviewStatus(item, data, orgId),
        draggable: item.status === "pending_review" && !item.skipped && item.parsed !== null && item.parsed.parentPosition === null,
      });
    }
    return result;
  }, [data, items, labels, orgId]);
  const loose = looseFigures(data);
  const issues = loose.length + groups.reduce((count, group) => count + group.items.filter((item) => item.status === "needs").length, 0);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (editing !== null || !current || event.defaultPrevented) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      const at = items.findIndex((item) => item.position === current.position);
      if (at < 0) return;
      const next = event.key === "ArrowRight" ? Math.min(items.length - 1, at + 1) : Math.max(0, at - 1);
      if (next === at) return;
      event.preventDefault();
      setSelected(items[next].position);
      setEditing(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [current, editing, items]);

  // A picture the import could not place: selected by its negative key.
  const figure = selected !== null && selected < 0 && loose.some(({ n }) => n === -selected) ? selected : null;

  if (!current) return <p className="muted">No questions to show.</p>;

  const status = reviewStatus(current, data, orgId);
  const flag = paperFlag(current, data, orgId);
  const currentLabel = labels.get(current.position) ?? current.label;
  const numberNote = paperNumberNote(current, currentLabel);
  const tag = current.status === "approved" ? "Approved" : status === "out" ? "Left out" : status === "done" ? "Fixed by you" : null;
  const stripGroups = groups.map((group) => ({
    ...group,
    items: group.items
      .filter((item) => !issuesOnly || item.status === "needs" || item.key === current.position)
      .map((item) => ({ ...item, current: figure === null && item.key === current.position })),
  }));
  if (loose.length > 0) {
    stripGroups.push({
      key: "pictures",
      section: "Unplaced pictures",
      items: loose.map(({ n }) => ({ key: -n, label: `F${n}`, status: "needs" as const, current: figure === -n })),
    });
  }

  const goTo = (position: number) => {
    setSelected(position);
    setEditing(null);
  };
  const at = figure === null ? items.indexOf(current) : -1;
  const step = (by: -1 | 1) => {
    const next = figure === null ? items[at + by] : items[0];
    if (next) goTo(next.position);
  };
  const missed = paperCheckSummary(data)?.missed ?? [];

  // A picture with no question has no original of its own to stand beside.
  const beside = sourceOpen && figure === null;
  const isEditing = figure === null && editing === current.position;
  const fixing = figure ?? (flag ? current.position : null);
  return (
    <ImageZoom>
    <div className={styles.review}>
      <p aria-live="polite" className="visually-hidden">{moved}</p>
      {isEditing ? null : (
        <div className={styles.stripWrap}>
          <QuestionStrip
            groups={stripGroups}
            legend={legend}
            onReorder={(key, onto) => {
              const next = placeItem(data, Number(key), Number(onto));
              if (next === data) return;
              onChange(next);
              setMoved(movedMessage(next, Number(key)));
            }}
            onSelect={(key) => goTo(Number(key))}
          />
          <label className={styles.issuesOnly}>
            <input checked={issuesOnly} onChange={(event) => setIssuesOnly(event.target.checked)} type="checkbox" />
            Show only what needs you ({issues})
          </label>
          <div className={styles.stepper}>
            <Button onClick={() => setSourceOpen(!sourceOpen)} variant="ghost">
              {sourceOpen ? "Hide original" : "View original"}
            </Button>
            <Button disabled={at <= 0} onClick={() => step(-1)} variant="secondary">Previous</Button>
            <Button disabled={at === items.length - 1} onClick={() => step(1)}>Next question</Button>
          </div>
        </div>
      )}
      {missed.length > 0 ? (
        <div className={styles.missed} role="alert">
          <strong>The paper seems to have {missed.length === 1 ? "a question" : `${missed.length} questions`} this import does not:</strong>
          <ul>
            {missed.slice(0, 5).map((line, index) => <li key={index}>{line}</li>)}
          </ul>
        </div>
      ) : null}
      <div className={beside ? besideStyles.beside : undefined}>
      {figure !== null ? (
        <article className={styles.item} key={figure}>
          <PaperFix data={data} embedded onChange={onChange} orgId={orgId} position={figure} />
        </article>
      ) : (
      <article className={styles.item} id={`q-${current.position}`} key={current.position}>
        {fixing !== null ? null : (
        <>
        <div className={styles.ctx}>
          <h3 className={styles.heading}>
            {sectionName(current)} · {paperName(current, currentLabel)}
          </h3>
          <span className={styles.meta}>{metaText(current, currentLabel)}</span>
          {numberNote ? <span className={styles.meta}>{numberNote}</span> : null}
          {tag ? <span className={status === "out" ? "pill muted" : "pill moss"}>{tag}</span> : null}
        </div>
        </>
        )}
        {isEditing ? (
          <PaperQuestionForm
            cancel={
              <Button onClick={() => setEditing(null)} variant="secondary">
                Cancel
              </Button>
            }
            data={data}
            item={current}
            onChange={(next) => {
              setEditing(null);
              onChange(next);
            }}
            orgId={orgId}
            submitLabel="Save"
          />
        ) : fixing !== null ? (
          <PaperFix data={data} embedded onChange={onChange} orgId={orgId} position={fixing} />
        ) : (
          <ItemView data={data} item={current} onChange={onChange} onEdit={() => setEditing(current.position)} onMoved={setMoved} />
        )}
      </article>
      )}
      {beside ? <OriginalView data={data} item={current} /> : null}
      </div>
    </div>
    </ImageZoom>
  );
}
