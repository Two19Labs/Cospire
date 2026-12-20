"use client";

import { useEffect, useMemo, useState } from "react";

import { QuestionDisplay } from "@/features/test-engine/components/question-display";
import { Button } from "@/shared/ui";
import type { ScrollPanelProps } from "@/shared/ui/scroll-panel";

import { findMissing } from "../missing-details";
import { applyMissingAnswers, joinableSet, looseFigures, moveItem, orderedItems, paperFlag, pendingItems, setParent, updateItem, type PaperData, type PaperItem } from "../paper-import";
import { MissingDetailsStep } from "./missing-details-step";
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
  switch (value % 10) {
    case 1:
      return `${value}st`;
    case 2:
      return `${value}nd`;
    case 3:
      return `${value}rd`;
    default:
      return `${value}th`;
  }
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
function paperName(item: PaperItem): string {
  const label = item.label.trim();
  const section = item.parsed?.sectionName.trim().replace(/\s+/g, " ");
  let name = label;
  if (section && label.toLowerCase().startsWith(`${section.toLowerCase()}, `)) name = label.slice(section.length + 2);
  return name.replace(/\s*\([^)]*overall\)\s*$/i, "").trim() || label;
}

function overallNumber(item: PaperItem): number {
  const match = /\((\d+)(?:st|nd|rd|th) overall\)/i.exec(item.label);
  return match ? Number(match[1]) : item.position + 1;
}

// The square's short label: the paper's own number inside its section.
function stripLabel(item: PaperItem): string {
  const name = paperName(item);
  const match = /^Q(\d+)$/i.exec(name);
  if (match) return match[1];
  if (item.parsed?.type === "di_stimulus") return "DI";
  return name.replace(/^Question\s+/i, "") || "?";
}

function metaText(item: PaperItem): string {
  const parsed = item.parsed;
  const parts = [`${ordinal(overallNumber(item))} overall`];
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
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- kept in the caller's signature
export function paperReviewPanel(data: PaperData, orgId: number): Pick<ScrollPanelProps, "header" | "index"> {
  const pending = data.items.filter((item) => item.status === "pending_review");
  const left = pending.filter((item) => item.skipped).length;
  const fixed = pending.filter((item) => item.seen && !item.skipped).length;
  const sets = data.items.filter((item) => item.parsed?.type === "di_stimulus").length;
  const questions = data.items.length - sets;
  return {
    header: (
      <p className={`muted ${styles.summary}`}>
        {questions} {questions === 1 ? "question" : "questions"}
        {sets > 0 ? ` in ${sets} ${sets === 1 ? "set" : "sets"}` : ""} · {fixed} fixed by you · {left} left out
      </p>
    ),
    index: undefined,
  };
}

// Section, order and set membership of one question (V2 structure).
function StructureControls({ data, item, onChange }: { data: PaperData; item: PaperItem; onChange: (data: PaperData) => void }) {
  const parsed = item.parsed;
  if (!parsed || item.status !== "pending_review" || item.skipped) return null;
  const child = parsed.parentPosition !== null;
  const join = joinableSet(data, item);
  const names = [...new Set([...data.sections.map((section) => section.name), ...data.newSections, ...data.items.flatMap((entry) => (entry.parsed?.sectionName.trim() ? [entry.parsed.sectionName.trim()] : []))])];
  const moveSection = (name: string) => {
    let next = updateItem(data, item.position, { parsed: { ...parsed, sectionName: name }, seen: true });
    for (const entry of next.items.filter((candidate) => candidate.parsed?.parentPosition === item.position)) {
      next = updateItem(next, entry.position, { parsed: { ...entry.parsed!, sectionName: name } });
    }
    onChange(next);
  };
  return (
    <div aria-label="Structure" className={styles.structure} role="group">
      {child ? null : (
        <>
          <label>
            Section{" "}
            <select onChange={(event) => moveSection(event.target.value)} value={parsed.sectionName.trim()}>
              {names.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
          <Button onClick={() => onChange(moveItem(data, item.position, -1))} variant="ghost">Move up</Button>
          <Button onClick={() => onChange(moveItem(data, item.position, 1))} variant="ghost">Move down</Button>
        </>
      )}
      {child ? <Button onClick={() => onChange(setParent(data, item.position, null))} variant="ghost">Remove from set</Button> : null}
      {join !== null ? <Button onClick={() => onChange(setParent(data, item.position, join))} variant="ghost">Add to the set above</Button> : null}
    </div>
  );
}

// The paper's own text with this question's opening words marked, and every
// picture with where it went, so placement can be checked against the source.
function SourceView({ data, item }: { data: PaperData; item: PaperItem }) {
  const text = data.sourceText;
  const words = (item.parsed?.body ?? "").replace(/\[\[[^\]]*\]\]/g, " ").split(/\s+/).filter(Boolean).slice(0, 6);
  const pattern = words.length > 0 ? new RegExp(words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+"), "i") : null;
  const match = text && pattern ? pattern.exec(text) : null;
  const pictures = Object.entries(data.figures?.paths ?? {}).map(([n, path]) => {
    const holder = data.items.find((entry) => entry.parsed?.images.includes(path) || entry.parsed?.solutionImages?.includes(path));
    const where = !holder ? (data.figures?.dismissed.includes(Number(n)) ? "ignored on purpose" : "not placed")
      : holder.parsed?.solutionImages?.includes(path) ? `solution of ${paperName(holder)}`
      : holder.parsed?.type === "di_stimulus" ? `shared by ${paperName(holder)}` : paperName(holder);
    return { n, url: data.imageUrls[path], where };
  });
  const markRef = (node: HTMLElement | null) => {
    if (node?.parentElement) node.parentElement.scrollTop = Math.max(0, node.offsetTop - 80);
  };
  return (
    <aside aria-label="Original paper" className={styles.source}>
      <p className={styles.adminLabel}>Original paper</p>
      {!text ? (
        <p className="muted">The original text is kept only while the import is open. Reopen the file in a new import to compare.</p>
      ) : (
        <pre className={styles.sourceText}>
          {match ? (
            <>
              {text.slice(0, match.index)}
              <mark ref={markRef}>{match[0]}</mark>
              {text.slice(match.index + match[0].length)}
            </>
          ) : text}
        </pre>
      )}
      {text && !match ? <p className="muted">This question&apos;s wording was not found in the paper as read.</p> : null}
      {pictures.length > 0 ? (
        <>
          <p className={styles.adminLabel}>Pictures ({pictures.length})</p>
          <ul className={styles.pictures}>
            {pictures.map((picture) => (
              <li key={picture.n}>
                {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
                {picture.url ? <img alt={`Figure ${picture.n}`} src={picture.url} /> : null}
                <span>Figure {picture.n}: {picture.where}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </aside>
  );
}

function ItemView({ data, item, onEdit, onChange }: { data: PaperData; item: PaperItem; onChange: (data: PaperData) => void; onEdit: () => void }) {
  const parsed = item.parsed;
  const out = isLeftOut(item);
  if (!parsed) return <p className="muted">This entry could not be read as a question, so it is not imported.</p>;
  const parent = parsed.parentPosition === null ? undefined : data.items.find((entry) => entry.position === parsed.parentPosition)?.parsed;
  const urls = (paths: string[]) => (paths ?? []).map((path) => data.imageUrls[path]).filter((url): url is string => Boolean(url));
  const options = parsed.options.flatMap((text, index) => (text.trim() ? [{ id: letter(index), text }] : []));
  const answer = answerText(item);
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
        {parsed.notes.length > 0 ? (
          <ul className={`muted ${styles.notes}`}>
            {parsed.notes.map((note) => (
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
        <StructureControls data={data} item={item} onChange={onChange} />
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

export function PaperReview({ data, onChange, orgId }: { data: PaperData; onChange: (data: PaperData) => void; orgId: number }) {
  const items = useMemo(() => orderedItems(data), [data]);
  const [sourceOpen, setSourceOpen] = useState(false);
  const [selected, setSelected] = useState<number | null>(() => data.focus ?? items[0]?.position ?? null);
  const [editing, setEditing] = useState<number | null>(null);
  const [issuesOnly, setIssuesOnly] = useState(false);
  const index = items.findIndex((item) => item.position === selected);
  const current = index >= 0 ? items[index] : items[0] ?? null;

  const groups = useMemo(() => {
    // One group per section, and one per shared set (DI, passage) inside it,
    // so a set's questions sit under its own heading as in the paper.
    const result: Array<{ key: string; section: string; items: Array<{ key: number; label: string; status: ReviewStatus }> }> = [];
    for (const item of items) {
      const parent = item.parsed?.type === "di_stimulus" ? item : items.find((entry) => entry.position === item.parsed?.parentPosition);
      const key = parent ? `set-${parent.position}` : `section-${sectionName(item)}`;
      // Consecutive runs only, so the strip keeps the paper's order.
      let group = result.at(-1)?.key === key ? result.at(-1) : undefined;
      if (!group) {
        group = { key, section: parent ? `${sectionName(parent)} · ${paperName(parent)}` : sectionName(item), items: [] };
        result.push(group);
      }
      group.items.push({ key: item.position, label: stripLabel(item), status: reviewStatus(item, data, orgId) });
    }
    return result;
  }, [data, items, orgId]);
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

  const bankSections = [...data.sections.map((section) => section.name), ...data.newSections];
  const staged = pendingItems(items).flatMap((item) => (item.parsed ? [item.parsed] : []));
  const missing = findMissing(staged, bankSections);
  const detailsNeeded = missing.marks || missing.sectionless > 0 || missing.unknownSections.length > 0;
  const detailsForm = detailsNeeded ? (
    <section aria-label="Missing details">
      <MissingDetailsStep
        bankSections={bankSections}
        items={staged}
        onDone={(answers) => onChange(applyMissingAnswers(data, answers))}
        submitLabel="Apply to the paper"
      />
    </section>
  ) : null;
  // A picture the import could not place: selected by its negative key.
  const figure = selected !== null && selected < 0 && loose.some(({ n }) => n === -selected) ? selected : null;

  if (!current) return <p className="muted">No questions to show.</p>;

  const status = reviewStatus(current, data, orgId);
  const flag = paperFlag(current, data, orgId);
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

  const isEditing = figure === null && editing === current.position;
  const fixing = figure ?? (flag ? current.position : null);
  return (
    <div className={styles.review}>
      {isEditing ? null : (
        <div className={styles.stripWrap}>
          <QuestionStrip groups={stripGroups} legend={legend} onSelect={(key) => goTo(Number(key))} />
          <label className={styles.issuesOnly}>
            <input checked={issuesOnly} onChange={(event) => setIssuesOnly(event.target.checked)} type="checkbox" />
            Show issues only ({issues})
          </label>
          <Button onClick={() => setSourceOpen(!sourceOpen)} variant="ghost">
            {sourceOpen ? "Hide original" : "View original"}
          </Button>
        </div>
      )}
      {detailsForm}
      <div className={sourceOpen ? styles.withSource : undefined}>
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
            {sectionName(current)} · {paperName(current)}
          </h3>
          <span className={styles.meta}>{metaText(current)}</span>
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
          <ItemView data={data} item={current} onChange={onChange} onEdit={() => setEditing(current.position)} />
        )}
      </article>
      )}
      {sourceOpen ? <SourceView data={data} item={current} /> : null}
      </div>
    </div>
  );
}
