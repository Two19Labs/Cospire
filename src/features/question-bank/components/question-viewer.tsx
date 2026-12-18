"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, type KeyboardEvent } from "react";

import { QuestionDisplay } from "@/features/test-engine/components/question-display";

import { neighbours, statusLabel, type ViewerQuestion, type ViewerSection } from "./question-viewer-types";
import styles from "./question-viewer.module.css";

export interface QuestionViewerProps {
  sections: ViewerSection[];
  // The selected question's id, from `?q=` in the URL. The component follows
  // it, and writes it back on every move so a refresh keeps the choice.
  selected?: number;
  onEdit?: (id: number) => void;
  rescoreWarning?: boolean;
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
//
// It is driven entirely by props; the caller reads `?q=` from the page and
// passes it as `selected`. Moving (a click, an arrow key) rewrites the URL, so
// the choice survives a refresh.
export function QuestionViewer({ sections, selected, onEdit, rescoreWarning }: QuestionViewerProps) {
  const router = useRouter();
  const pathname = usePathname();

  // The active section is where the selected question lives, so no section
  // state of its own is needed: `?q=` decides everything.
  const activeIndex = useMemo(() => {
    if (selected !== undefined) {
      const index = sections.findIndex((section) => section.questions.some((question) => question.id === selected));
      if (index !== -1) return index;
    }
    return sections.length > 0 ? 0 : -1;
  }, [sections, selected]);

  const questions = activeIndex >= 0 ? sections[activeIndex].questions : [];
  const current = questions.find((question) => question.id === selected) ?? questions[0] ?? null;

  const squareRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const focusRequest = useRef<number | null>(null);

  const select = (id: number) => {
    router.replace(`${pathname}?q=${id}`, { scroll: false });
  };

  // Move to another square and hand focus to it once it is drawn.
  const move = (id: number) => {
    focusRequest.current = questions.findIndex((question) => question.id === id);
    select(id);
  };

  useEffect(() => {
    const index = focusRequest.current;
    if (index === null) return;
    focusRequest.current = null;
    squareRefs.current[index]?.focus();
  }, [current]);

  const onSquareKeyDown = (event: KeyboardEvent<HTMLButtonElement>, question: ViewerQuestion) => {
    const index = questions.findIndex((entry) => entry.id === question.id);
    const target =
      event.key === "ArrowRight" ? (index < questions.length - 1 ? questions[index + 1] : null)
      : event.key === "ArrowLeft" ? (index > 0 ? questions[index - 1] : null)
      : event.key === "Home" ? questions[0]
      : event.key === "End" ? questions[questions.length - 1]
      : null;
    if (!target) return;
    event.preventDefault();
    move(target.id);
  };

  if (sections.length === 0 || !current) {
    return <p className="panel-empty">No questions to show.</p>;
  }

  const { previous, next } = neighbours(questions, current.id);

  return (
    <div className={styles.viewer}>
      <div aria-label="Sections" className={styles.sections} role="group">
        {sections.map((section, index) => (
          <button
            aria-current={index === activeIndex ? "true" : undefined}
            className={`${styles.sectionTab} ${index === activeIndex ? styles.sectionTabActive : ""}`}
            key={section.title}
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

      <div className={styles.admin}>
        <span className={styles.adminLabel}>Admin only</span>
        <div className={styles.keyBlock}>
          <p className={styles.keyLabel}>Answer</p>
          <p className={styles.keyText}>{current.answer || "Not set"}</p>
        </div>
        <div className={styles.keyBlock}>
          <p className={styles.keyLabel}>Solution</p>
          <p className={styles.keyText}>{current.solution || "None."}</p>
          {current.solutionImageUrls.map((url) => (
            // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not optimisable
            <img alt="" className={styles.solutionImage} key={url} src={url} />
          ))}
        </div>
      </div>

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
              onClick={() => previous && move(previous.id)}
              type="button"
            >
              ◀ Previous
            </button>
            <button
              className="button button--ghost button--compact"
              disabled={!next}
              onClick={() => next && move(next.id)}
              type="button"
            >
              Next ▶
            </button>
          </div>
          {onEdit ? (
            <button className="button button--primary button--compact" onClick={() => onEdit(current.id)} type="button">
              Edit
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
