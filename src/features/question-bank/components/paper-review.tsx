"use client";

import { useEffect, useMemo, useState } from "react";

import { QuestionDisplay } from "@/features/test-engine/components/question-display";
import { Button } from "@/shared/ui";
import type { ScrollPanelProps } from "@/shared/ui/scroll-panel";

import { updateItem, type PaperData, type PaperItem } from "../paper-import";
import { questionTypeLabels } from "../question-input";
import { PaperQuestionForm } from "./paper-fix";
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

type ReviewStatus = "plain" | "done" | "out";

function reviewStatus(item: PaperItem): ReviewStatus {
  if (isLeftOut(item)) return "out";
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

const legend: Array<{ status: "plain" | "done" | "out"; label: string }> = [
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
  const items = data.items;
  const [selected, setSelected] = useState<number | null>(() => data.focus ?? items[0]?.position ?? null);
  const [editing, setEditing] = useState<number | null>(null);
  const index = items.findIndex((item) => item.position === selected);
  const current = index >= 0 ? items[index] : items[0] ?? null;

  const groups = useMemo(() => {
    const result: Array<{ section: string; items: Array<{ key: number; label: string; status: ReviewStatus }> }> = [];
    for (const item of items) {
      const section = sectionName(item);
      let group = result.find((entry) => entry.section === section);
      if (!group) {
        group = { section, items: [] };
        result.push(group);
      }
      group.items.push({ key: item.position, label: stripLabel(item), status: reviewStatus(item) });
    }
    return result;
  }, [items]);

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

  if (!current) return <p className="muted">No questions to show.</p>;

  const status = reviewStatus(current);
  const tag = current.status === "approved" ? "Approved" : status === "out" ? "Left out" : status === "done" ? "Fixed by you" : null;
  const stripGroups = groups.map((group) => ({
    ...group,
    items: group.items.map((item) => ({ ...item, current: item.key === current.position })),
  }));

  const goTo = (position: number) => {
    setSelected(position);
    setEditing(null);
  };

  const isEditing = editing === current.position;
  return (
    <div className={styles.review}>
      {isEditing ? null : (
        <div className={styles.stripWrap}>
          <QuestionStrip groups={stripGroups} legend={legend} onSelect={(key) => goTo(Number(key))} />
        </div>
      )}
      <article className={styles.item} id={`q-${current.position}`} key={current.position}>
        <div className={styles.ctx}>
          <h3 className={styles.heading}>
            {sectionName(current)} · {paperName(current)}
          </h3>
          <span className={styles.meta}>{metaText(current)}</span>
          {tag ? <span className={status === "out" ? "pill muted" : "pill moss"}>{tag}</span> : null}
        </div>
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
        ) : (
          <ItemView data={data} item={current} onChange={onChange} onEdit={() => setEditing(current.position)} />
        )}
      </article>
    </div>
  );
}
