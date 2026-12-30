import type { ReactNode, Ref } from "react";

import type { QuestionType } from "@/features/question-bank/question-input";

import { RichText } from "./rich-text";
import styles from "./exam.module.css";

export interface QuestionPassage {
  body: string;
  imageUrls: string[];
}

export interface QuestionDisplayProps {
  // The answer control the exam draws for a student to answer in. Omitted by
  // the question viewer, which shows the static student view instead.
  answer?: ReactNode;
  body: string;
  imageUrls: string[];
  // Static options for the viewer. Ignored when `answer` is given.
  options?: { id: string; text: string }[];
  // The DI passage drawn beside the question.
  passage?: QuestionPassage | null;
  // The exam's scroll target: the question pane it scrolls to top on each move.
  questionRef?: Ref<HTMLDivElement>;
  type: QuestionType;
}

// The pure rendering of one question a student meets: the DI passage beside it,
// the body and figures, the "select all" hint, and either the caller's answer
// control (the exam) or the static student view (the question viewer). No
// state, no timers, no submission -- it only draws.
export function QuestionDisplay({ answer, body, imageUrls, options = [], passage, questionRef, type }: QuestionDisplayProps) {
  return (
    <>
      {passage ? (
        // Keyed by the passage: it keeps its scroll while moving through the set,
        // and a different set starts at its top.
        <div className={styles.passage} key={passage.body}>
          <RichText className={styles.body} text={passage.body} />
          {passage.imageUrls.map((url) => (
            // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not optimisable
            <img alt="" className={styles.image} key={url} src={url} />
          ))}
        </div>
      ) : null}
      <div className={styles.question} ref={questionRef}>
        <RichText className={styles.body} text={body} />
        {imageUrls.map((url) => (
          // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not optimisable
          <img alt="" className={styles.image} key={url} src={url} />
        ))}
        {type === "mcq_multi" ? (
          <span className={styles.hint}>Select all that apply. Marks are given only when every correct option is chosen.</span>
        ) : null}
        {answer ?? <StudentAnswer options={options} type={type} />}
      </div>
    </>
  );
}

// The non-interactive student view (the question viewer): options as lettered
// rows, or a disabled box for a typed or essay answer.
function StudentAnswer({ options, type }: { options: { id: string; text: string }[]; type: QuestionType }) {
  if (type === "numerical") {
    return (
      <div className={styles.typed}>
        <span className={styles.eyebrow}>Type your answer</span>
        <input aria-label="Answer box" disabled placeholder="Your answer" />
      </div>
    );
  }
  if (type === "essay") {
    return (
      <div className={styles.typed}>
        <span className={styles.eyebrow}>Write your essay</span>
        <textarea aria-label="Answer box" className={styles.essay} disabled placeholder="Your answer" rows={14} />
      </div>
    );
  }
  return (
    <div className={styles.options}>
      {options.map((option, position) => (
        <div className={`${styles.option} ${styles.optionStatic}`} key={option.id}>
          <span aria-hidden="true" className={styles.letter}>
            {String.fromCharCode(65 + position)}
          </span>
          <RichText className={styles.body} text={option.text} />
        </div>
      ))}
    </div>
  );
}
