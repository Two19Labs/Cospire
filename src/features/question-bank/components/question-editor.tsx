"use client";

import { useSearchParams } from "next/navigation";
import { useActionState, useId, useState, type ReactNode } from "react";

import { sectionName as displayName } from "@/features/test-engine/paper";
import { SubmitButton, Tabs } from "@/shared/ui";

import { saveQuestionAction } from "../actions/question-actions";
import { parseQuestionType } from "../list-params";
import {
  initialQuestionEditorState,
  optionFieldCount,
  type QuestionEditorState,
  type QuestionFormValues,
  newSectionValue,
} from "../question-form";
import { difficulties, maxWordLimit, questionTypeLabels, questionTypes, type QuestionType } from "../question-input";
import type { QuestionSection } from "../queries/list-sections";
import { ImageZoom } from "./image-zoom";
import { ImageField, type PaperPicture } from "./image-field";
import { PendingOverlay } from "./pending-overlay";
import styles from "./question-editor.module.css";

// One editor for all five question types. A Client Component for
// `useActionState`, which keeps the author's typing on the page when a save is
// refused, and for the type tabs and the student preview, which follow what is
// typed. It still posts as a plain form with scripting off.
//
// Every block a type needs is drawn and the ones the chosen type does not use
// are `hidden`, never unmounted: choosing another type keeps what was typed, and
// the server reads only the fields its type uses.
//
// The type is fixed once a question exists. Moving between types changes the
// shape of the answer entirely, and the database refuses the one move that
// would orphan a DI set's sub-questions.

// v9's tab names for the five types.
const tabLabels: Record<QuestionType, string> = {
  di_stimulus: "DI set",
  essay: "Essay",
  mcq: "Single correct",
  mcq_multi: "Multiple correct",
  numerical: "Typed answer",
};

export interface QuestionEditorProps {
  // The import review screen approves instead of saving. Same form, same
  // fields; a different Server Action and one more hidden field.
  action?: (state: QuestionEditorState, formData: FormData) => Promise<QuestionEditorState>;
  // A host that owns the form state (the import review row), so the outcome
  // stays on the screen after the row changes.
  state?: QuestionEditorState;
  formAction?: (payload: FormData) => void;
  // Offers "New section…", posted as `newSection`. Only an import takes it.
  allowNewSection?: boolean;
  // Further submit buttons beside the main one, each posting its own name and
  // value: the import review uses them for "save as a corrected version of …".
  alternateSubmits?: Array<{ label: string; name: string; value: string }>;
  cancel?: ReactNode;
  hidden?: Record<string, string>;
  imageUrls: Record<string, string>;
  initialValues: QuestionFormValues;
  orgId: number;
  // Passed only by the paper import editor so authors can reuse extracted figures.
  paperPictures?: PaperPicture[];
  // The question page (v9 a-question) draws the type tabs, the card and the
  // student preview, and leaves Save to its header, which names this form by
  // `formId`. Without it the editor is the plain panel the import review uses.
  page?: {
    formId: string;
    // A saved question: the tabs show its type and cannot change it.
    locked: boolean;
    // The types a new question may be switched between.
    types: readonly QuestionType[];
  };
  parent: { body: string; id: number; sectionId: number } | null;
  questionId: number | null;
  sections: QuestionSection[];
  topics: string[];
  submitLabel?: string;
  type: QuestionType;
}

export const emptyQuestionValues: QuestionFormValues = {
  accepted: "",
  body: "",
  correctOptions: [],
  difficulty: "",
  images: [],
  marks: "",
  options: [],
  sectionId: "",
  solution: "",
  solutionImages: [],
  tolerance: "",
  topic: "",
  wordLimit: "",
};

// What a student will meet, from what has been typed so far.
function StudentPreview({ body, options, type }: { body: string; options: string[]; type: QuestionType }) {
  const shown = options.map((option) => option.trim()).filter((option) => option !== "");
  return (
    <aside className={styles.preview}>
      <p className={`k ${styles.previewLabel}`}>Student preview</p>
      <div className={styles.previewCard}>
        <p className={`question-text ${styles.previewBody}`}>{body.trim() || <span className="muted">The question appears here.</span>}</p>
        {type === "mcq" || type === "mcq_multi" ? (
          <div className={styles.previewOpts}>
            {shown.map((option, index) => (
              <div className={styles.qopt} key={index}>
                <span className={styles.letter}>{String.fromCharCode(65 + index)}</span>
                {option}
              </div>
            ))}
          </div>
        ) : null}
        {type === "numerical" ? (
          <input aria-label="Answer box" className={`input ${styles.previewNote}`} disabled placeholder="Type your answer" />
        ) : null}
        {type === "essay" ? (
          <textarea aria-label="Answer box" className={`input input--area ${styles.previewNote}`} disabled placeholder="Write your answer here" rows={4} />
        ) : null}
        {type === "di_stimulus" ? <p className={`field__hint ${styles.previewNote}`}>Its sub-questions follow the passage.</p> : null}
      </div>
    </aside>
  );
}

export function QuestionEditor({
  action: saveAction = saveQuestionAction,
  state: ownedState,
  formAction,
  allowNewSection = false,
  alternateSubmits = [],
  cancel,
  hidden = {},
  imageUrls,
  initialValues,
  orgId,
  page,
  paperPictures,
  parent,
  questionId,
  sections,
  submitLabel,
  topics,
  type: serverType,
}: QuestionEditorProps) {
  const [ownState, ownAction] = useActionState(saveAction, initialQuestionEditorState);
  const state = ownedState ?? ownState;
  const action = formAction ?? ownAction;
  const values = state.values ?? initialValues;
  // Per-instance ids: the import review screen shows several editors at once.
  const uid = useId();
  const id = (name: string) => `${uid}-${name}`;
  const topicListId = id("topics");

  // A new question's type follows the tabs, which keep it in `?type=`. A saved
  // question, and the import review, keep the type they were given.
  const asked = useSearchParams().get("type");
  const requested = page && !page.locked ? parseQuestionType(asked) : null;
  // A sub-question cannot be a set or an essay, whatever the URL says.
  const first = page && !page.locked && !page.types.includes(serverType) ? page.types[0] : serverType;
  const type = requested && page?.types.includes(requested) ? requested : first;

  // The two fields the student preview echoes.
  const [namingSection, setNamingSection] = useState(false);
  const [body, setBody] = useState(values.body);
  const [optionTexts, setOptionTexts] = useState(() =>
    Array.from({ length: optionFieldCount }, (_, index) => values.options[index] ?? ""),
  );

  const isSet = type === "di_stimulus";
  // An essay has no options and no key: the choice and numerical blocks below
  // are hidden for it, and the marks it carries are the most a marker may
  // award.
  const isEssay = type === "essay";
  const isChoice = type === "mcq" || type === "mcq_multi";

  // Enough rows for what is written plus two spare, and never fewer than four.
  // Without JavaScript there is no "add option" button, so the spare rows are
  // how a fifth option gets added: save, and two more appear.
  const filled = values.options.filter((option) => option.trim() !== "").length;
  const optionRows = Math.min(optionFieldCount, Math.max(4, filled + 2, values.options.length));

  const sectionName = parent ? sections.find((section) => section.id === parent.sectionId)?.name : null;

  const hiddenInputs = (
    <>
      <input name="type" type="hidden" value={type} />
      {questionId ? <input name="questionId" type="hidden" value={questionId} /> : null}
      {parent ? <input name="parentId" type="hidden" value={parent.id} /> : null}
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} name={name} type="hidden" value={value} />
      ))}
    </>
  );

  const problems =
    state.problems.length > 0 ? (
      <div className="notice notice--error" role="alert">
        <p>This question was not saved:</p>
        <ul>
          {state.problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      </div>
    ) : null;

  const fields = (
    <div className={styles.frm}>
      <div className={styles.f2}>
        {parent ? (
          <div className="field">
            <span className="field__label">Section</span>
            <input name="sectionId" type="hidden" value={parent.sectionId} />
            <input className="input" readOnly value={sectionName ? displayName(sectionName) : "The DI set's section"} />
            <span className="field__hint">A sub-question is always in its set&apos;s section.</span>
          </div>
        ) : (
          <label className="field" htmlFor={id("section")}>
            <span className="field__label">Section</span>
            <select
              className="input"
              defaultValue={values.sectionId}
              id={id("section")}
              name="sectionId"
              onChange={(event) => setNamingSection(event.target.value === newSectionValue)}
              required
            >
              <option value="">Choose a section</option>
              {sections.map((section) => (
                <option key={section.id} value={section.id}>
                  {displayName(section.name)}
                </option>
              ))}
              {allowNewSection ? <option value={newSectionValue}>New section…</option> : null}
            </select>
            {namingSection ? (
              <>
                <input aria-label="New section name" autoFocus className="input" maxLength={60} name="newSection" placeholder="e.g. General Knowledge" required />
                <span className="field__hint">Added to the question bank when this import is approved.</span>
              </>
            ) : null}
          </label>
        )}

        <label className="field" htmlFor={id("topic")}>
          <span className="field__label">Topic</span>
          <input
            className="input"
            defaultValue={values.topic}
            id={id("topic")}
            list={topicListId}
            maxLength={100}
            name="topic"
            placeholder="e.g. Percentages"
            required
          />
          <datalist id={topicListId}>
            {topics.map((topic) => (
              <option key={topic} value={topic} />
            ))}
          </datalist>
        </label>

        <label className="field" htmlFor={id("difficulty")}>
          <span className="field__label">Difficulty</span>
          <select className="input" defaultValue={values.difficulty} id={id("difficulty")} name="difficulty" required>
            <option value="">Choose</option>
            {difficulties.map((difficulty) => (
              <option key={difficulty} value={difficulty}>
                {difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}
              </option>
            ))}
          </select>
        </label>

        {/* A DI set carries no marks: its sub-questions do. */}
        <div hidden={isSet}>
          <label className="field" htmlFor={id("marks")}>
            <span className="field__label">Marks</span>
            <input
              className="input"
              defaultValue={values.marks}
              id={id("marks")}
              inputMode="decimal"
              name="marks"
              placeholder="e.g. 3"
              required={!isSet}
            />
          </label>
        </div>
      </div>

      {parent ? (
        <div className="field">
          <span className="field__label">DI set</span>
          <p className="question-text muted">{parent.body}</p>
        </div>
      ) : null}

      <label className="field" htmlFor={id("body")}>
        <span className="field__label">{isSet ? "Passage or chart description" : isEssay ? "Essay prompt" : "Question"}</span>
        <textarea
          className="input input--area"
          id={id("body")}
          name="body"
          onChange={(event) => setBody(event.target.value)}
          required
          rows={isSet || isEssay ? 6 : 3}
          value={body}
        />
        <span className="field__hint">
          Plain text. Line breaks are kept, and symbols such as ½ x² √ π ≤ can be
          typed or pasted in.
        </span>
      </label>

      <ImageField
        initialImages={values.images}
        initialUrls={imageUrls}
        orgId={orgId}
        paperPictures={paperPictures}
        passage={isSet}
      />

      <div hidden={!isChoice}>
        <fieldset className="field">
          <legend className="field__label">
            Options, tick the {type === "mcq_multi" ? "correct ones" : "correct one"}
          </legend>
          <div className={styles.opts}>
            {Array.from({ length: optionRows }, (_, index) => (
              <label className={styles.opt} key={index}>
                <input
                  aria-label={`Option ${index + 1} is correct`}
                  defaultChecked={values.correctOptions.includes(index)}
                  name="correct"
                  type={type === "mcq_multi" ? "checkbox" : "radio"}
                  value={index}
                />
                <input
                  aria-label={`Option ${index + 1}`}
                  className={`input ${styles.optText}`}
                  maxLength={2000}
                  name={`option-${index}`}
                  onChange={(event) =>
                    setOptionTexts((current) => current.map((text, at) => (at === index ? event.target.value : text)))
                  }
                  placeholder={`Option ${String.fromCharCode(65 + index)}`}
                  value={optionTexts[index]}
                />
              </label>
            ))}
          </div>
          <span className="field__hint">Blank rows are ignored. Save to get more rows, up to ten.</span>
        </fieldset>
      </div>

      <div hidden={type !== "numerical"}>
        <div className={styles.frm}>
          <label className="field" htmlFor={id("accepted")}>
            <span className="field__label">Correct answer</span>
            <textarea
              className="input input--area"
              defaultValue={values.accepted}
              id={id("accepted")}
              name="accepted"
              required={type === "numerical"}
              rows={2}
            />
            <span className="field__hint">
              One accepted form per line. 0.5, .50 and 1/2 count as the same number,
              so one line is usually enough.
            </span>
          </label>
          <label className="field" htmlFor={id("tolerance")}>
            <span className="field__label">Tolerance (optional)</span>
            <input
              className="input"
              defaultValue={values.tolerance}
              id={id("tolerance")}
              inputMode="decimal"
              name="tolerance"
              placeholder="e.g. 0.01"
            />
            <span className="field__hint">How far from the answer still counts as correct. Blank means exact.</span>
          </label>
        </div>
      </div>

      {isEssay ? (
        <label className="field" htmlFor={id("wordLimit")}>
          <span className="field__label">Word limit (optional)</span>
          <input
            className="input"
            defaultValue={values.wordLimit}
            id={id("wordLimit")}
            inputMode="numeric"
            max={maxWordLimit}
            min={1}
            name="wordLimit"
            placeholder="e.g. 250"
            type="number"
          />
          <span className="field__hint">The student sees their word count against it. An essay that runs over can still be handed in; whoever marks it sees by how much.</span>
        </label>
      ) : null}
      {isEssay ? (
        <p className="field__hint">
          No answer key: an essay is marked by an admin or the student&apos;s mentor
          after the attempt, out of the marks set here.
        </p>
      ) : null}
      {isSet ? (
        <p className="field__hint">Save the passage, then add its sub-questions, which carry the marks.</p>
      ) : null}

      <div hidden={isSet}>
        <label className="field" htmlFor={id("solution")}>
          <span className="field__label">Solution</span>
          <textarea
            className="input input--area"
            defaultValue={values.solution}
            id={id("solution")}
            name="solution"
            rows={3}
          />
          <span className="field__hint">Optional. Shown to students after they submit.</span>
        </label>
        <ImageField
          initialImages={values.solutionImages}
          initialUrls={imageUrls}
          label="Solution images (optional)"
          name="solutionImages"
          orgId={orgId}
          paperPictures={paperPictures}
        />
      </div>
    </div>
  );

  if (!page) {
    return (
      <form action={action} className="panel stack-form">
        {hiddenInputs}

        <div className="panel__header">
          <div>
            <h2>{questionTypeLabels[type]}</h2>
            <p className="muted">
              {isSet
                ? "The shared passage or chart. Save it, then add its sub-questions, which carry the marks."
                : isEssay
                  ? "No options and no answer key: an essay is marked by an admin or the student's mentor after the attempt, out of the marks set here."
                  : "Section, topic, difficulty and marks are required on every question."}
            </p>
          </div>
        </div>

        {problems}
        {fields}

        <div className="form-end">
          {cancel}
          {alternateSubmits.map((submit) => (
            <button className="button button--secondary" key={`${submit.name}-${submit.value}`} name={submit.name} type="submit" value={submit.value}>
              {submit.label}
            </button>
          ))}
          <SubmitButton pendingLabel="Saving…">
            {submitLabel ?? (questionId ? "Save changes" : "Save question")}
          </SubmitButton>
        </div>
      </form>
    );
  }

  return (
    <ImageZoom>
    <div className={styles.wb}>
      {page.locked ? (
        <nav aria-label="Question type" className="tabs" title="A saved question keeps its type.">
          {questionTypes.map((option) => (
            <span
              aria-current={option === type ? "page" : undefined}
              aria-disabled={option === type ? undefined : true}
              className={`tabs__link${option === type ? " tabs__link--current" : ""} ${styles.locked}`}
              key={option}
            >
              {tabLabels[option]}
            </span>
          ))}
        </nav>
      ) : (
        <Tabs
          initial={first}
          label="Question type"
          param="type"
          tabs={page.types.map((option) => ({ content: null, key: option, label: tabLabels[option] }))}
        />
      )}

      <div className={`g2 ${styles.grid}`}>
        <form action={action} className={styles.card} id={page.formId}>
          {hiddenInputs}
          {problems}
          {fields}
          <PendingOverlay detail="Keep this tab open." label="Saving the question…" />
        </form>
        <StudentPreview body={body} options={optionTexts.slice(0, optionRows)} type={type} />
      </div>
    </div>
    </ImageZoom>
  );
}
