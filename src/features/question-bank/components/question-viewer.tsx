"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { startTransition, useMemo, useOptimistic, useRef, type KeyboardEvent } from "react";

import { PanelLink } from "@/shared/ui";

import { QuestionDisplay } from "@/features/test-engine/components/question-display";
import { RichText } from "@/features/test-engine/components/rich-text";

import { ImageZoom } from "./image-zoom";
import { neighbours, statusLabel, type ViewerQuestion, type ViewerSection } from "./question-viewer-types";
import styles from "./question-viewer.module.css";

export interface QuestionViewerProps {
  sections: ViewerSection[];
  // The question to show when the URL has no selection.
  selected?: number;
  onEdit?: (id: number) => void;
  rescoreWarning?: boolean;
  editPanel?: string;
  preview?: boolean;
}

// The colour each status draws its square in (ok/warn/error from globals.css).
const statusClass = {
  ok: styles.squareOk,
  "needs-answer": styles.squareNeeds,
  "figure-missing": styles.squareFigure,
} as const;

// The admin's view of a paper's questions (v9 a-mock "view questions"): section
// tabs, a strip of numbered squares coloured by status, the student view of the
// chosen question, and the answer and solution under it, marked "Admin only".
export function QuestionViewer({ sections, selected, onEdit, rescoreWarning, editPanel, preview }: QuestionViewerProps) {
  const router = useRouter();
  const queryId = useSearchParams().get("q");
  const [activeId, setActiveId] = useOptimistic(queryId ? Number(queryId) : selected);

  // The active section is where the selected question lives, so no section
  // state of its own is needed: `?q=` decides everything.
  const activeIndex = useMemo(() => {
    if (activeId !== undefined) {
      const index = sections.findIndex((section) => section.questions.some((question) => question.id === activeId));
      if (index !== -1) return index;
    }
    return sections.findIndex((section) => section.questions.length > 0);
  }, [sections, activeId]);

  const questions = activeIndex >= 0 ? sections[activeIndex].questions : [];
  const current = questions.find((question) => question.id === activeId) ?? questions[0] ?? null;

  const squareRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const select = (id: number) => {
    const url = new URL(window.location.href);
    url.searchParams.set("q", String(id));
    if (editPanel) {
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      return;
    }
    startTransition(() => {
      setActiveId(id);
      router.replace(url.pathname + url.search + url.hash, { scroll: false });
    });
  };

  const onSquareKeyDown = (event: KeyboardEvent<HTMLButtonElement>, question: ViewerQuestion) => {
    const { previous, next } = neighbours(questions, question.id);
    const target =
      event.key === "ArrowRight" ? next
      : event.key === "ArrowLeft" ? previous
      : event.key === "Home" ? questions[0]
      : event.key === "End" ? questions[questions.length - 1]
      : null;
    if (!target) return;
    event.preventDefault();
    squareRefs.current[questions.indexOf(target)]?.focus();
    select(target.id);
  };

  if (sections.length === 0 || !current) {
    return <p className="panel-empty">No questions to show.</p>;
  }

  const { previous, next } = neighbours(questions, current.id);

  return (
    <ImageZoom>
    <div className={styles.viewer}>
      <div aria-label="Sections" className={styles.sections} role="group">
        {sections.map((section, index) => (
          <button
            aria-current={index === activeIndex ? "true" : undefined}
            className={`${styles.sectionTab} ${index === activeIndex ? styles.sectionTabActive : ""}`}
            disabled={section.questions.length === 0}
            key={`${index}-${section.title}`}
            onClick={() => {
              const first = section.questions[0];
              if (first) select(first.id);
            }}
            type="button"
          >
            {section.title}
          </button>
        ))}
      </div>

      <div aria-label="Questions" className={styles.squares} role="group">
        {questions.map((question, index) => {
          const isCurrent = question.id === current.id;
          return (
            <button
              aria-current={isCurrent ? "true" : undefined}
              aria-label={`Question ${question.number}: ${statusLabel[question.status]}`}
              className={`${styles.square} ${statusClass[question.status]} ${isCurrent ? styles.squareCurrent : ""}`}
              key={question.id}
              onClick={() => select(question.id)}
              onKeyDown={(event) => onSquareKeyDown(event, question)}
              ref={(element) => {
                squareRefs.current[index] = element;
              }}
              tabIndex={isCurrent ? 0 : -1}
              type="button"
            >
              {question.number}
            </button>
          );
        })}
      </div>

      <div className={styles.stage}>
        {current.passage ? (
          <div className={styles.split}>
            <QuestionDisplay
              body={current.body}
              imageUrls={current.imageUrls}
              options={current.options}
              passage={current.passage}
              type={current.type}
            />
          </div>
        ) : (
          <QuestionDisplay body={current.body} imageUrls={current.imageUrls} options={current.options} passage={null} type={current.type} />
        )}
      </div>

      <details className={styles.admin} key={current.id} open={!preview}>
        <summary>{preview ? "Show answer" : "Answer and solution"}</summary>
        <span className={styles.adminLabel}>Admin only</span>
        <div className={styles.keyBlock}>
          <p className={styles.keyLabel}>Answer</p>
          <p className={styles.keyText}>{current.answer || "Not set"}</p>
        </div>
        <div className={styles.keyBlock}>
          <p className={styles.keyLabel}>Solution</p>
          {current.solution || current.solutionImageUrls.length === 0 ? (
            <RichText className={styles.keyText} text={current.solution || "None."} />
          ) : null}
          {current.solutionImageUrls.map((url) => (
            // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not optimisable
            <img alt="" className={styles.solutionImage} key={url} src={url} />
          ))}
        </div>
      </details>

      <div className={styles.foot}>
        {rescoreWarning ? (
          <p className={styles.warning} role="status">
            This question is in a published mock with attempts. Changing the answer rescores them.
          </p>
        ) : null}
        <div className={styles.footActions}>
          <div className={styles.nav}>
            <button
              className="button button--ghost button--compact"
              disabled={!previous}
              onClick={() => previous && select(previous.id)}
              type="button"
            >
              ◀ Previous
            </button>
            <button
              className="button button--ghost button--compact"
              disabled={!next}
              onClick={() => next && select(next.id)}
              type="button"
            >
              Next ▶
            </button>
          </div>
          {editPanel ? (
            <PanelLink className="button button--primary button--compact" extra={{ edit: current.id, q: current.id }} kind="work" name={editPanel} title="Edit question">
              Edit
            </PanelLink>
          ) : onEdit ? (
            <button className="button button--primary button--compact" onClick={() => onEdit(current.id)} type="button">
              Edit
            </button>
          ) : null}
        </div>
      </div>
    </div>
    </ImageZoom>
  );
}
