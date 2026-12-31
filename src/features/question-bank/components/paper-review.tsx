"use client";

import { useEffect, useMemo, useState } from "react";

import { QuestionDisplay } from "@/features/test-engine/components/question-display";
import { sectionName as displayName } from "@/features/test-engine/paper";
import { Button } from "@/shared/ui";

import { originalFor } from "../original-store";
import {
  currentLabels,
  joinableSet,
  looseFigures,
  moveItem,
  moveToSection,
  nameKey,
  orderedItems,
  exactMatches,
  inLinkedSet,
  linkToBank,
  paperCheckSummary,
  paperFindings,
  paperFlag,
  paperNumberNote,
  placeItem,
  sectionNumber,
  setParent,
  shortLabel,
  toLookAt,
  updateItem,
  type PaperData,
  type PaperItem,
} from "../paper-import";
import { ImageZoom } from "./image-zoom";
import { OriginalView } from "./original-view";
import { formatQuestionId } from "../question-id";
import { questionTypeLabels } from "../question-input";
import { MissingDetailsStrip } from "./missing-details-step";
import { NewTopicsStrip } from "./new-topics-strip";
import { PaperFix, PaperQuestionForm } from "./paper-fix";
import fix from "./paper-fix.module.css";
import { QuestionStrip } from "./question-strip";
import styles from "./paper-review.module.css";

// Check: every question in a list down the side, what needs a look marked, one
// question at a time with its original beside it. The left and right arrow keys
// move between questions.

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

function reviewStatus(item: PaperItem, needs: ReadonlySet<number>): ReviewStatus {
  if (isLeftOut(item)) return "out";
  if (needs.has(item.position)) return "needs";
  if (item.status === "approved" || item.seen || item.decision) return "done";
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
  { status: "done", label: "Done by you" },
  { status: "out", label: "Left out" },
];

// What was read and what the admin changed, in one line.
function summaryLine(data: PaperData): string {
  const pending = data.items.filter((item) => item.status === "pending_review");
  const left = pending.filter((item) => item.skipped).length;
  const sets = data.items.filter((item) => item.parsed?.type === "di_stimulus").length;
  const questions = data.items.length - sets;
  const check = paperCheckSummary(data);
  return `${questions} ${questions === 1 ? "question" : "questions"}${sets > 0 ? `, ${sets} ${sets === 1 ? "set" : "sets"}` : ""} · ${left} left out${check && check.total > 0 ? ` · ${check.matched} of ${check.total} match the paper` : ""}`;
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

// Section, order and set membership of one question.
function StructureControls({ data, item, onChange, onMoved }: { data: PaperData; item: PaperItem; onChange: (data: PaperData) => void; onMoved: (message: string) => void }) {
  const parsed = item.parsed;
  if (!parsed || item.status !== "pending_review" || item.skipped) return null;
  if (inLinkedSet(data, item)) return null;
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
              {names.map((name) => <option key={name} value={name}>{displayName(name)}</option>)}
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
        {item.decision && item.status === "pending_review" && !item.skipped ? (
          <p className={styles.decided}>
            {item.decision.kind === "add"
              ? "Added as a new question."
              : item.decision.kind === "link"
                ? `Using the bank's copy (${formatQuestionId(item.decision.questionId)}).`
                : `Updates the bank's copy (${formatQuestionId(item.decision.questionId)}).`}{" "}
            <Button onClick={() => onChange(updateItem(data, item.position, { decision: undefined }))} variant="ghost">Ask me again</Button>
          </p>
        ) : null}
        {inLinkedSet(data, item) ? (
          <p className="muted">This set uses the bank&apos;s copy, with all its questions. To change that, open the set.</p>
        ) : item.status === "pending_review" ? (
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
  // Closed when there is no original to show, so the question gets the width.
  const [sourceOpen, setSourceOpen] = useState(Boolean(data.sourceText));
  useEffect(() => {
    let live = true;
    originalFor(data.batchId).then((original) => live && original && setSourceOpen(true), () => undefined);
    return () => {
      live = false;
    };
  }, [data.batchId]);
  const [selected, setSelected] = useState<number | null>(() => data.focus ?? start ?? toLookAt(data, orgId)[0] ?? items[0]?.position ?? null);
  useEffect(() => {
    if (selected !== null) onQuestion?.(selected);
  }, [selected, onQuestion]);
  // A jump from Publish's "Show it" is used once, so a later visit opens where the admin was.
  useEffect(() => {
    if (data.focus !== undefined) onChange({ ...data, focus: undefined });
  }, [data, onChange]);
  const [editing, setEditing] = useState<number | null>(null);
  const [issuesOnly, setIssuesOnly] = useState(false);
  const [moved, setMoved] = useState("");
  const labels = useMemo(() => currentLabels(data), [data]);
  const index = items.findIndex((item) => item.position === selected);
  const current = index >= 0 ? items[index] : items[0] ?? null;
  const look = useMemo(() => toLookAt(data, orgId), [data, orgId]);
  const needs = useMemo(() => new Set(look), [look]);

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
        group = { key, section: displayName(sectionName(parent ?? item)), items: [] };
        result.push(group);
      }
      group.items.push({
        key: item.position,
        label: stripLabel(item, labels.get(item.position) ?? item.label),
        set: parent ? `set-${parent.position}` : undefined,
        status: reviewStatus(item, needs),
        draggable: item.status === "pending_review" && !item.skipped && item.parsed !== null && item.parsed.parentPosition === null,
      });
    }
    return result;
  }, [items, labels, needs]);
  const loose = looseFigures(data);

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
  const figure = selected !== null && selected < 0 && needs.has(selected) ? selected : null;

  if (!current) return <p className="muted">No questions to show.</p>;

  const status = reviewStatus(current, needs);
  const flag = paperFlag(current, data, orgId);
  const currentLabel = labels.get(current.position) ?? current.label;
  const numberNote = paperNumberNote(current, currentLabel);
  const tag = current.status === "approved" ? "Approved" : status === "out" ? "Left out" : status === "done" ? "Done by you" : null;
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
  // The next one that needs the admin, in the order of the list, then the pictures.
  const order = [...items.map((item) => item.position), ...loose.map(({ n }) => -n)];
  const after = order.indexOf(figure ?? current.position) + 1;
  const nextWaiting = [...order.slice(after), ...order.slice(0, Math.max(0, after - 1))].find((position) => needs.has(position));
  const missed = paperCheckSummary(data)?.missed ?? [];
  const exact = exactMatches(data, orgId);
  const useBankCopies = () => {
    onChange(exact.reduce((next, match) => linkToBank(next, match.position, match.questionId, true), data));
  };
  const linked = data.items.flatMap((item) => (item.status === "pending_review" && item.decision && "bulk" in item.decision && item.decision.bulk ? [item.position] : []));
  const undo = () => {
    onChange(linked.reduce((next, position) => updateItem(next, position, { decision: undefined }), data));
  };

  // A picture with no question has no original of its own to stand beside.
  const beside = sourceOpen && figure === null;
  const isEditing = figure === null && editing === current.position;
  const fixing = figure ?? (flag ? current.position : null);
  return (
    <ImageZoom>
    <div className={fix.fixShell}>
      <p aria-live="polite" className="visually-hidden">{moved}</p>
      <div className={`${fix.fix} ${fix.fixWithStrip} ${beside ? fix.withOriginal : ""}`}>
        <div className={fix.stripWrap}>
          <label className={styles.issuesOnly}>
            <input checked={issuesOnly} onChange={(event) => setIssuesOnly(event.target.checked)} type="checkbox" />
            Show only what needs you ({look.length})
          </label>
          <QuestionStrip
            groups={stripGroups}
            layout="sidebar"
            legend={legend}
            onReorder={(key, onto) => {
              const next = placeItem(data, Number(key), Number(onto));
              if (next === data) return;
              onChange(next);
              setMoved(movedMessage(next, Number(key)));
            }}
            onSelect={(key) => goTo(Number(key))}
          />
        </div>
        <div className={fix.fixMain}>
          <MissingDetailsStrip data={data} onChange={onChange} />
          <NewTopicsStrip data={data} onChange={onChange} />
          {exact.length > 0 ? (
            <div className={styles.bulk}>
              <Button onClick={useBankCopies}>
                Use the bank&apos;s copy for {exact.length === 1 ? "the 1 exact match" : `all ${exact.length} exact matches`}
              </Button>
              <span className="muted">Same words, options, answer and picture.</span>
            </div>
          ) : null}
          {linked.length > 0 ? (
            <p className={styles.bulk} role="status">
              Using the bank&apos;s copy for {linked.length} {linked.length === 1 ? "question" : "questions"}.
              <Button onClick={undo} variant="secondary">Undo</Button>
            </p>
          ) : null}
          {missed.length > 0 ? (
            <div className={styles.missed} role="alert">
              <strong>The paper seems to have {missed.length === 1 ? "a question" : `${missed.length} questions`} this import does not:</strong>
              <ul>
                {missed.slice(0, 5).map((line, index) => <li key={index}>{line}</li>)}
              </ul>
            </div>
          ) : null}
          <p className={`muted ${styles.summary}`}>{summaryLine(data)}</p>
          {isEditing ? null : (
            <div className={styles.stepper}>
              <Button disabled={at <= 0} onClick={() => step(-1)} variant="secondary">Previous</Button>
              <Button disabled={at === items.length - 1} onClick={() => step(1)} variant="secondary">Next question</Button>
              {nextWaiting === undefined ? null : <Button onClick={() => goTo(nextWaiting)}>Next to look at</Button>}
              <Button onClick={() => setSourceOpen(!sourceOpen)} variant="ghost">
                {sourceOpen ? "Hide original" : "View original"}
              </Button>
            </div>
          )}
          {figure !== null ? (
            <article className={styles.item} key={figure}>
              <PaperFix data={data} onChange={onChange} orgId={orgId} position={figure} />
            </article>
          ) : (
            <article className={styles.item} id={`q-${current.position}`} key={current.position}>
              {fixing !== null ? null : (
                <div className={styles.ctx}>
                  <h3 className={styles.heading}>
                    {displayName(sectionName(current))} · {paperName(current, currentLabel)}
                  </h3>
                  <span className={styles.meta}>{metaText(current, currentLabel)}</span>
                  {numberNote ? <span className={styles.meta}>{numberNote}</span> : null}
                  {current.parsed?.duplicate?.kind === "same" ? <span className="pill moss">Already in the bank as {formatQuestionId(current.parsed.duplicate.questionId)}: that copy is used</span> : null}
                  {tag ? <span className={status === "out" ? "pill muted" : "pill moss"}>{tag}</span> : null}
                </div>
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
                />
              ) : fixing !== null ? (
                <PaperFix data={data} onChange={onChange} orgId={orgId} position={fixing} />
              ) : (
                <ItemView data={data} item={current} onChange={onChange} onEdit={() => setEditing(current.position)} onMoved={setMoved} />
              )}
            </article>
          )}
        </div>
        {beside ? (
          <div className={fix.originalColumn}>
            <OriginalView data={data} item={current} />
          </div>
        ) : null}
      </div>
    </div>
    </ImageZoom>
  );
}
