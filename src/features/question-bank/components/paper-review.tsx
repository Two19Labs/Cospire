"use client";

import { useState } from "react";

import { QuestionDisplay } from "@/features/test-engine/components/question-display";
import { Button } from "@/shared/ui";
import type { ScrollPanelProps } from "@/shared/ui/scroll-panel";

import { shortLabel, updateItem, paperStatus, type PaperData, type PaperItem } from "../paper-import";
import { questionTypeLabels } from "../question-input";
import { PaperQuestionForm } from "./paper-fix";
import answerStyles from "./question-viewer.module.css";
import styles from "./paper-import.module.css";

// "Look over all": every question as a student sees it, with the answer under
// it, in the popup's own scrolling panel and a narrow index that jumps to one.

const letter = (index: number) => String.fromCharCode(65 + index);

function answerText(item: PaperItem): string {
  const parsed = item.parsed;
  if (!parsed) return "";
  if (parsed.type === "numerical") return parsed.accepted.filter(Boolean).join(", ");
  return parsed.correctOptions.map(letter).join(", ");
}

// The fixed top of the panel: what was read and what the admin changed.
export function paperReviewPanel(data: PaperData, orgId: number): Pick<ScrollPanelProps, "header" | "index"> {
  const pending = data.items.filter((item) => item.status === "pending_review");
  const left = pending.filter((item) => item.skipped).length;
  const fixed = pending.filter((item) => item.seen && !item.skipped).length;
  const sets = data.items.filter((item) => item.parsed?.type === "di_stimulus").length;
  const questions = data.items.length - sets;
  return {
    header: (
      <p className={styles.counts}>
        {questions} {questions === 1 ? "question" : "questions"}
        {sets > 0 ? ` in ${sets} ${sets === 1 ? "set" : "sets"}` : ""} · {fixed} fixed by you · {left} left out
      </p>
    ),
    index: data.items.map((item) => ({ id: `q-${item.position}`, label: shortLabel(item.label), status: paperStatus(item, data, orgId) })),
  };
}

function ItemView({ data, item, onEdit, onChange }: { data: PaperData; item: PaperItem; onChange: (data: PaperData) => void; onEdit: () => void }) {
  const parsed = item.parsed;
  const out = item.skipped || item.status === "rejected";
  if (!parsed) return <p className="muted">This entry could not be read as a question, so it is not imported.</p>;
  const parent = parsed.parentPosition === null ? undefined : data.items.find((entry) => entry.position === parsed.parentPosition)?.parsed;
  const urls = (paths: string[]) => (paths ?? []).map((path) => data.imageUrls[path]).filter((url): url is string => Boolean(url));
  const options = parsed.options.flatMap((text, index) => (text.trim() ? [{ id: letter(index), text }] : []));
  const answer = answerText(item);

  return (
    <>
      <div className={out ? styles.left : undefined}>
        <QuestionDisplay
          body={parsed.body}
          imageUrls={urls(parsed.images)}
          options={options}
          passage={parent ? { body: parent.body, imageUrls: urls(parent.images) } : null}
          type={parsed.type}
        />
      </div>
      {parsed.type === "di_stimulus" ? null : (
        <div className={answerStyles.keyBlock}>
          <p className={answerStyles.keyLabel}>
            Answer <span className="muted">· admin only</span>
          </p>
          <p className={answerStyles.keyText}>{answer || "Not set"}</p>
          {parsed.solution ? <p className={answerStyles.keyText}>{parsed.solution}</p> : null}
          {urls(parsed.solutionImages).map((url) => (
            // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not optimisable
            <img alt="" className={answerStyles.solutionImage} key={url} src={url} />
          ))}
        </div>
      )}
      {parsed.notes.length > 0 ? <ul className="muted">{parsed.notes.map((note) => <li key={note}>{note}</li>)}</ul> : null}
      <div className={styles.itemActions}>
        {item.status === "pending_review" && !item.skipped ? (
          <Button onClick={onEdit} variant="secondary">Edit</Button>
        ) : null}
        {item.status === "pending_review" ? (
          <Button onClick={() => onChange(updateItem(data, item.position, { skipped: !item.skipped }))} variant="ghost">
            {item.skipped ? "Put it back" : "Leave it out"}
          </Button>
        ) : null}
      </div>
    </>
  );
}

export function PaperReview({ data, onChange, orgId }: { data: PaperData; onChange: (data: PaperData) => void; orgId: number }) {
  const [editing, setEditing] = useState<number | null>(null);
  return (
    <>
      {data.items.map((item) => {
        const parsed = item.parsed;
        const status = item.status === "approved" ? "Approved" : item.status === "rejected" || item.skipped ? "Left out" : null;
        return (
          <article className={styles.item} id={`q-${item.position}`} key={item.position}>
            <div className={styles.itemHead}>
              <h3>{item.label}</h3>
              <span className="muted">
                {parsed ? `${questionTypeLabels[parsed.type]}${parsed.difficulty ? ` · ${parsed.difficulty} (guessed)` : ""}${parsed.marks ? ` · ${parsed.marks} marks` : ""}` : "Unreadable"}
              </span>
              {status ? <span className={status === "Approved" ? "pill moss" : "pill muted"}>{status}</span> : null}
            </div>
            {editing === item.position ? (
              <PaperQuestionForm
                cancel={<Button onClick={() => setEditing(null)} variant="secondary">Cancel</Button>}
                data={data}
                item={item}
                onChange={(next) => {
                  setEditing(null);
                  onChange(next);
                }}
                orgId={orgId}
                submitLabel="Save"
              />
            ) : (
              <ItemView data={data} item={item} onChange={onChange} onEdit={() => setEditing(item.position)} />
            )}
          </article>
        );
      })}
    </>
  );
}
