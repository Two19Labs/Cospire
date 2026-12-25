"use client";

import { useState } from "react";

import { useImportStepContext } from "@/features/import-flow/import-flow";
import { QuestionDisplay } from "@/features/test-engine/components/question-display";
import { Button } from "@/shared/ui";

import { looseFigures, orderedItems, paperCheckSummary, type PaperData, type PaperItem } from "../paper-import";
import { ImageZoom } from "./image-zoom";
import styles from "./paper-review.module.css";

// Finish (V2): what will be saved, before Save as draft. Every check is
// computed from the import itself; one that fails links to the question.

const included = (item: PaperItem) => item.parsed !== null && item.status !== "rejected" && !item.skipped;
const sectionOf = (item: PaperItem) => item.parsed?.sectionName.trim().replace(/\s+/g, " ") || "No section";
const letter = (index: number) => String.fromCharCode(65 + index);

const linked = (item: PaperItem | undefined) =>
  item?.parsed?.duplicate?.kind === "same" || item?.parsed?.duplicate?.kind === "repeat" || item?.decision?.kind === "link";

// Reused: linked to a bank question, or a question of a set that is.
function reused(item: PaperItem, data: PaperData): boolean {
  const parent = item.parsed?.parentPosition;
  return linked(item) || (parent != null && linked(data.items.find((entry) => entry.position === parent)));
}

export function paperFinishFacts(data: PaperData) {
  const items = orderedItems(data);
  const questions = items.filter((item) => included(item) && item.parsed?.type !== "di_stimulus");
  const sections: Array<{ name: string; questions: number; marks: number }> = [];
  for (const item of questions) {
    const name = sectionOf(item);
    let section = sections.find((entry) => entry.name.toLowerCase() === name.toLowerCase());
    if (!section) sections.push((section = { name, questions: 0, marks: 0 }));
    section.questions += 1;
    section.marks += Number(item.parsed?.marks) || 0;
  }
  const excluded = items.filter((item) => item.parsed?.type !== "di_stimulus" && !included(item)).length;
  const reusedCount = questions.filter((item) => reused(item, data)).length;
  const corrected = questions.filter((item) => item.decision?.kind === "into").length;
  const emptySets = items.filter((item) => included(item) && item.parsed?.type === "di_stimulus" && !questions.some((child) => child.parsed?.parentPosition === item.position));
  const noAnswer = questions.filter((item) => {
    const parsed = item.parsed!;
    if (parsed.type === "essay") return false;
    return parsed.type === "numerical" ? !parsed.accepted.some((value) => value.trim()) : parsed.correctOptions.length === 0;
  });
  const pictures = data.figures?.total ?? 0;
  const unplaced = looseFigures(data).length;
  return { corrected, emptySets, excluded, items, noAnswer, pictures, questions, reused: reusedCount, sections, unplaced };
}

export function PaperFinish({ data, onChange }: { data: PaperData; onChange: (data: PaperData) => void }) {
  const [preview, setPreview] = useState(false);
  const step = useImportStepContext();
  const facts = paperFinishFacts(data);
  const total = facts.sections.reduce((sum, section) => sum + section.marks, 0);
  const match = paperCheckSummary(data);
  const open = (position: number) => {
    onChange({ ...data, focus: position });
    step?.back?.();
  };
  const checks: Array<{ ok: boolean; text: string; at?: number }> = [
    facts.noAnswer.length === 0
      ? { ok: true, text: `All ${facts.questions.length} questions have answers` }
      : { ok: false, text: `${facts.noAnswer.length} without an answer`, at: facts.noAnswer[0].position },
    facts.unplaced === 0
      ? { ok: true, text: facts.pictures === 0 ? "No pictures were taken from the paper" : `All ${facts.pictures} pictures accounted for` }
      : { ok: false, text: `${facts.unplaced} of ${facts.pictures} pictures not placed` },
    facts.emptySets.length === 0
      ? { ok: true, text: "Every set has its questions" }
      : { ok: false, text: `${facts.emptySets.length} set with no questions left`, at: facts.emptySets[0].position },
    ...(match === null
      ? []
      : [
          match.differ === 0
            ? { ok: true, text: `All ${match.total} questions and passages checked against the paper` }
            : { ok: false, text: `${match.differ} still differ from the paper` },
          ...(match.missed.length > 0 ? [{ ok: false, text: `${match.missed.length} in the paper may be missing from this import` }] : []),
        ]),
  ];
  const urls = (paths: string[] | undefined) => (paths ?? []).map((path) => data.imageUrls[path]).filter((url): url is string => Boolean(url));
  const totalTitle = data.settings.title.trim();

  return (
    <ImageZoom>
    <section aria-label="Paper summary" className="stack-form">
      <h3>{totalTitle || "Untitled mock"}</h3>
      <table className={styles.summaryTable}>
        <thead>
          <tr><th>Section</th><th>Questions</th><th>Marks</th></tr>
        </thead>
        <tbody>
          {facts.sections.map((section) => (
            <tr key={section.name}><td>{section.name}</td><td>{section.questions}</td><td>{section.marks}</td></tr>
          ))}
        </tbody>
        <tfoot>
          <tr><th>Total</th><th>{facts.questions.length}</th><th>{total}</th></tr>
        </tfoot>
      </table>
      <p className="muted">
        {facts.questions.length - facts.reused - facts.corrected} added to the bank · {facts.reused} reused from the bank
        {facts.corrected > 0 ? ` · ${facts.corrected} saved as corrected versions` : ""} · {facts.excluded} excluded
      </p>
      {facts.questions.length === 0 ? <p role="alert">Every question is excluded. Go back to Review and restore at least one.</p> : null}
      <ul className={styles.checks}>
        {checks.map((check) => (
          <li className={check.ok ? styles.checkOk : styles.checkBad} key={check.text}>
            <span aria-hidden="true">{check.ok ? "✓" : "!"}</span> {check.text}
            {check.at !== undefined ? <> · <button className="link" onClick={() => open(check.at!)} type="button">Show it</button></> : null}
          </li>
        ))}
      </ul>
      <div>
        <Button onClick={() => setPreview(!preview)} variant="secondary">{preview ? "Hide questions" : "Look over every question"}</Button>
      </div>
      {preview ? (
        <ol aria-label="Student preview" className={styles.preview}>
          {facts.questions.map((item, index) => {
            const parsed = item.parsed!;
            const parent = parsed.parentPosition == null ? undefined : data.items.find((entry) => entry.position === parsed.parentPosition)?.parsed;
            return (
              <li key={item.position}>
                <p className="muted">{sectionOf(item)} · Question {index + 1} · {parsed.marks || "?"} {Number(parsed.marks) === 1 ? "mark" : "marks"}</p>
                <QuestionDisplay
                  body={parsed.body}
                  imageUrls={urls(parsed.images)}
                  options={parsed.options.flatMap((text, at) => (text.trim() ? [{ id: letter(at), text }] : []))}
                  passage={parent ? { body: parent.body, imageUrls: urls(parent.images) } : null}
                  type={parsed.type}
                />
                {parsed.type !== "di_stimulus" ? (
                  <div className={styles.previewSolution}>
                    <p><strong>Answer:</strong> {parsed.type === "numerical" ? parsed.accepted.join(" or ") || "none" : parsed.correctOptions.map(letter).join(", ") || "none"}</p>
                    <p><strong>Solution:</strong> {parsed.solution.trim() || (parsed.solutionImages.length ? "" : "none")}</p>
                    {urls(parsed.solutionImages).map((url) => (
                      // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not optimisable
                      <img alt="Solution picture" key={url} src={url} />
                    ))}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      ) : null}
    </section>
    </ImageZoom>
  );
}
