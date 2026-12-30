"use client";

import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";

import { createBrowserSupabaseClient } from "@/shared/db/supabase/browser";
import { Button } from "@/shared/ui";

import { questionPositionLabels } from "../anchor-match";
import { matchSection, stagedToFormValues } from "../import-review";
import { normaliseSectionName, type StagedQuestion } from "../import-spec";
import { draftToFormValues, newSectionValue, readQuestionForm, type QuestionEditorState, initialQuestionEditorState } from "../question-form";
import { formatQuestionId } from "../question-id";
import { diffWords, type Difference } from "../duplicates";
import { maxImages, validateQuestion } from "../question-input";
import {
  currentLabels,
  dismissFigure,
  linkToBank,
  looseFigures,
  movePlacedFigure,
  nameKey,
  orderedItems,
  paperFindings,
  paperFlags,
  paperNumberNote,
  pendingItems,
  placedFigureNumber,
  placeFigure,
  updateItem,
  withSection,
  withSyncedFigures,
  type PaperData,
  type PaperFlag,
  type PaperItem,
} from "../paper-import";
import type { QuestionSection } from "../queries/list-sections";
import {
  buildQuestionImagePath,
  describeImageRejection,
  questionImagesBucket,
  questionImageTypes,
} from "../storage";
import type { PaperPicture } from "./image-field";
import { QuestionEditor } from "./question-editor";
import styles from "./paper-fix.module.css";

// One question of an import in the question editor, saved into the import's own
// state rather than into the bank: nothing reaches the bank until the whole
// import is approved. Used to fix a flagged question and to edit any other.

function bankSections(data: PaperData): QuestionSection[] {
  const created = data.newSections.map((name, index) => ({ id: -(index + 1), name, questionCount: 0, sortOrder: 0 }));
  return [...data.sections.map((section) => ({ ...section, questionCount: 0, sortOrder: 0 })), ...created];
}

export function PaperQuestionForm({
  cancel,
  data,
  item,
  onChange,
  orgId,
  submitLabel = "Save",
}: {
  cancel?: React.ReactNode;
  data: PaperData;
  item: PaperItem;
  onChange: (data: PaperData) => void;
  orgId: number;
  submitLabel?: string;
}) {
  const [state, setState] = useState<QuestionEditorState>(initialQuestionEditorState);
  const parsed = item.parsed;
  if (!parsed) return null;
  const sections = bankSections(data);
  const parentItem = parsed.parentPosition === null ? null : data.items.find((entry) => entry.position === parsed.parentPosition);
  const parentSectionId = parentItem?.parsed ? matchSection(parentItem.parsed.sectionName, sections) : null;
  const parent = parentItem?.parsed ? { body: parentItem.parsed.body, id: 0, sectionId: parentSectionId ?? 0 } : null;

  function save(formData: FormData) {
    if (!parsed) return;
    const { draft } = readQuestionForm(formData);
    // Read here because a section this import will create has no id of its own
    // yet (`bankSections`), which the bank's form reader rightly refuses.
    const chosen = String(formData.get("sectionId") ?? "");
    const typed = chosen === newSectionValue ? normaliseSectionName(String(formData.get("newSection") ?? "")) : "";
    const section = typed
      ? (sections.find((entry) => nameKey(entry.name) === nameKey(typed)) ?? { id: -(sections.length + 1), name: typed })
      : sections.find((entry) => String(entry.id) === chosen);
    const sectionId = parent ? parent.sectionId || 1 : (section?.id ?? null);
    const { problems } = validateQuestion({ ...draft, parentId: parent ? 1 : null, sectionId: sectionId || null, type: parsed.type }, orgId);
    if (problems.length > 0) {
      setState({ problems, values: { ...draftToFormValues(draft), sectionId: section && section.id !== -(sections.length + 1) ? String(section.id) : "" } });
      return;
    }
    setState(initialQuestionEditorState);
    onChange(
      updateItem(withSection(data, parent ? null : (section?.name ?? null)), item.position, {
        parsed: {
          ...parsed,
          accepted: draft.accepted,
          body: draft.body,
          correctOptions: draft.correctOptions,
          difficulty: draft.difficulty,
          marks: draft.marks,
          options: draft.options,
          sectionName: parent ? parsed.sectionName : section?.name ?? parsed.sectionName,
          solution: draft.solution,
          tolerance: draft.tolerance,
          topic: draft.topic,
          ...withSyncedFigures(parsed, draft.images, draft.solutionImages, data.figures?.paths),
        },
        seen: true,
      }),
    );
  }

  return (
    <QuestionEditor
      allowNewSection
      cancel={cancel}
      formAction={save}
      imageUrls={data.imageUrls}
      initialValues={stagedToFormValues(parsed, matchSection(parsed.sectionName, sections))}
      key={`${item.position}-${parsed.body.length}-${(parsed.images ?? []).join(",")}-${(parsed.solutionImages ?? []).join(",")}`}
      orgId={orgId}
      paperPictures={paperPictures(data)}
      parent={parent}
      questionId={null}
      sections={sections}
      state={state}
      submitLabel={submitLabel}
      topics={data.topics}
      type={parsed.type}
    />
  );
}

// The fix for one flagged question (or one picture not placed), shown on Check
// in the question's place: only the control its flag needs. Edits are written
// with updateItem: a decision, skipped or seen.

type CommitFix = (patch: Partial<PaperItem>, extraImageUrls?: Record<string, string>) => void;

function noop() {
  return undefined;
}

function letterFor(index: number): string {
  return String.fromCharCode(65 + index);
}

function isChoice(parsed: StagedQuestion): boolean {
  return parsed.type === "mcq" || parsed.type === "mcq_multi";
}

function validAnswers(parsed: StagedQuestion): number[] {
  return parsed.correctOptions.filter(
    (index) => Number.isInteger(index) && index >= 0 && index < parsed.options.length && parsed.options[index].trim() !== "",
  );
}

function flagKindLabel(flag: PaperFlag, parsed: StagedQuestion | null): string {
  if (flag.kind === "decision") return "Possible duplicate";
  if (flag.kind === "figure") return "Figure missing";
  if (flag.kind === "placed") return "Check this picture";
  if (flag.kind === "check") return "Differs from the paper";
  if (flag.kind === "unreadable") return "Unreadable";
  const noChoiceAnswer = parsed !== null && isChoice(parsed) && validAnswers(parsed).length === 0;
  const noTypedAnswer = parsed !== null && parsed.type === "numerical" && parsed.accepted.every((form) => form.trim() === "");
  if (noChoiceAnswer || noTypedAnswer) return "No answer";
  return "Needs a fix";
}

// "Quantitative Aptitude, Q3 (3rd overall)" -> heading "Quantitative Aptitude · Q3", "3rd overall".
function labelParts(label: string): { overall: string | null; short: string; title: string } {
  const match = /\((\d+(?:st|nd|rd|th) overall)\)\s*$/.exec(label);
  const overall = match ? match[1] : null;
  const base = (match ? label.slice(0, match.index) : label).trim().replace(/,$/, "");
  const comma = base.indexOf(", ");
  const section = comma >= 0 ? base.slice(0, comma).trim() : "";
  const short = (comma >= 0 ? base.slice(comma + 2) : base).trim() || "Question";
  return { overall, short, title: section ? `${section} · ${short}` : short };
}

// "Figure 3 was not taken out of the document..." -> "Figure 3 was not placed on a question".
function figureNotice(reason: string): string {
  const match = /Figures?\s+((?:\d+(?:\s*,\s*)?)+)/i.exec(reason);
  const numbers = match
    ? match[1]
        .split(/\s*,\s*/)
        .map((entry) => entry.trim())
        .filter(Boolean)
    : [];
  if (numbers.length === 0) return "A figure was not placed on a question";
  if (numbers.length === 1) return `Figure ${numbers[0]} was not placed on a question`;
  return `Figures ${numbers.join(", ")} were not placed on a question`;
}

function CheckIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height="13"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="3"
      viewBox="0 0 24 24"
      width="13"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

function ImageIcon() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height="26"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.6"
      viewBox="0 0 24 24"
      width="26"
    >
      <rect height="16" rx="2" width="18" x="3" y="4" />
      <circle cx="9" cy="10" fill="none" r="2" />
      <path d="M21 16l-5-5-9 9" />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg
      aria-hidden="true"
      className="icon"
      fill="none"
      height="16"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      width="16"
    >
      <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />
    </svg>
  );
}

function imageUrls(data: PaperData, paths: string[] | undefined): string[] {
  return (paths ?? []).map((path) => data.imageUrls[path]).filter((url): url is string => Boolean(url));
}

function paperPictures(data: PaperData): PaperPicture[] {
  const paths = data.figures?.paths;
  if (!paths) return [];
  return Object.entries(paths)
    .map(([raw, path]) => ({ n: Number(raw), path }))
    .filter((entry) => Number.isInteger(entry.n))
    .sort((a, b) => a.n - b.n)
    .flatMap(({ n, path }) => {
      const [url] = imageUrls(data, [path]);
      return url ? [{ label: `Figure ${n}`, path, url }] : [];
    });
}

function FigureImages({ urls }: { urls: string[] }) {
  if (urls.length === 0) return null;
  return (
    <div className={styles.figures}>
      {urls.map((url) => (
        // eslint-disable-next-line @next/next/no-img-element -- signed Storage URL, not optimisable
        <img alt="Question figure" className={styles.figureImage} key={url} src={url} />
      ))}
    </div>
  );
}

// The question as a student meets it: its DI passage beside it when it has
// one, the body, its figures, then whatever control the flag needs and its
// options.
function StudentQuestion({
  children,
  data,
  item,
  middle,
}: {
  children?: ReactNode;
  data: PaperData;
  item: PaperItem;
  middle?: ReactNode;
}) {
  const parsed = item.parsed;
  if (!parsed) return null;
  const parent = parsed.parentPosition === null ? null : (data.items.find((entry) => entry.position === parsed.parentPosition)?.parsed ?? null);
  return (
    <div className={parent ? styles.split : styles.student}>
      {parent ? (
        <aside className={styles.passage}>
          <span className={styles.passageLabel}>Passage</span>
          <p className={styles.passageBody}>{parent.body}</p>
          <FigureImages urls={imageUrls(data, parent.images)} />
        </aside>
      ) : null}
      <div className={styles.questionCol}>
        <p className={styles.questionBody}>{parsed.body}</p>
        <FigureImages urls={imageUrls(data, parsed.images)} />
        {middle}
        {children}
      </div>
    </div>
  );
}

function ChooseOptions({
  multiple,
  onToggle,
  options,
  picked,
}: {
  multiple: boolean;
  onToggle: (index: number) => void;
  options: string[];
  picked: number[];
}) {
  return (
    <div aria-label="Correct answer" className={styles.options} role={multiple ? "group" : "radiogroup"}>
      {options.map((text, index) => {
        const selected = picked.includes(index);
        return (
          <button
            aria-checked={selected}
            className={`${styles.option} ${styles.optionButton} ${selected ? styles.optionSelected : ""}`}
            key={index}
            onClick={() => onToggle(index)}
            role={multiple ? "checkbox" : "radio"}
            type="button"
          >
            <span className={styles.optionLetter}>{letterFor(index)}</span>
            <span className={styles.optionText}>{text}</span>
            {selected ? (
              <span className={styles.correctMark}>
                <CheckIcon />
                Correct answer
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

function StaticOptions({ options }: { options: string[] }) {
  if (options.length === 0) return null;
  return (
    <div className={styles.options}>
      {options.map((text, index) => (
        <div className={styles.option} key={index}>
          <span className={styles.optionLetter}>{letterFor(index)}</span>
          <span className={styles.optionText}>{text}</span>
        </div>
      ))}
    </div>
  );
}

function ReadOnlyAnswer({ parsed }: { parsed: StagedQuestion }) {
  if (isChoice(parsed)) return <StaticOptions options={parsed.options} />;
  if (parsed.type === "numerical") {
    return (
      <div className={styles.typed}>
        <span className={styles.typedLabel}>Type your answer</span>
        <input aria-label="Answer box" className="input" disabled placeholder="Your answer" />
      </div>
    );
  }
  if (parsed.type === "essay") {
    return (
      <div className={styles.typed}>
        <span className={styles.typedLabel}>Write your essay</span>
        <textarea aria-label="Answer box" className="input" disabled placeholder="Your answer" rows={3} />
      </div>
    );
  }
  return null;
}

function FixFooter({
  leaveLabel = "Leave it out",
  onLeave,
  save,
  saveLabel = "Save",
}: {
  leaveLabel?: string;
  onLeave: () => void;
  save?: { disabled: boolean; onClick: () => void };
  saveLabel?: string;
}) {
  return (
    <div className={styles.inlineActions}>
      {save ? (
        <Button disabled={save.disabled} onClick={save.onClick}>
          {saveLabel}
        </Button>
      ) : null}
      <button className={`button button--ghost ${styles.leaveButton}`} onClick={onLeave} type="button">
        {leaveLabel}
      </button>
    </div>
  );
}

// A flag for "no answer": click the correct option(s) and optionally write a
// solution. Saving writes correctOptions, solution and seen onto the item.
function AnswerFix({
  data,
  item,
  onCommit,
  onLeave,
  parsed,
}: {
  data: PaperData;
  item: PaperItem;
  onCommit: CommitFix;
  onLeave: () => void;
  parsed: StagedQuestion;
}) {
  const [picked, setPicked] = useState<number[]>([]);
  const [solution, setSolution] = useState(() => parsed.solution);
  const multiple = parsed.type === "mcq_multi";
  const ready = picked.length > 0;

  function toggle(index: number) {
    setPicked((current) => {
      if (!multiple) return [index];
      return current.includes(index) ? current.filter((entry) => entry !== index) : [...current, index];
    });
  }

  function saveNext() {
    if (!ready) return;
    onCommit({ parsed: { ...parsed, correctOptions: [...picked].sort((a, b) => a - b), solution }, seen: true });
  }

  return (
    <>
      <StudentQuestion data={data} item={item}>
        <ChooseOptions multiple={multiple} onToggle={toggle} options={parsed.options} picked={picked} />
        <label className={`field ${styles.solutionBox}`}>
          <span>
            Solution <span className="muted">(optional, students see it after they submit)</span>
          </span>
          <textarea
            className="input"
            onChange={(event) => setSolution(event.target.value)}
            placeholder="How to get the answer"
            rows={2}
            value={solution}
          />
        </label>
        {imageUrls(data, parsed.solutionImages).length > 0 ? (
          <div className={styles.solutionBox}>
            <span className="muted">Solution picture from the paper. Click to enlarge, then pick the answer above.</span>
            {imageUrls(data, parsed.solutionImages).map((url) => (
              // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not optimisable
              <img alt="Solution picture" className={styles.previewImage} key={url} src={url} />
            ))}
          </div>
        ) : null}
      </StudentQuestion>
      <FixFooter onLeave={onLeave} save={{ disabled: !ready, onClick: saveNext }} />
    </>
  );
}

const differenceText: Record<Difference, string> = {
  answer: "the answer",
  options: "the options",
  picture: "the picture",
  questions: "the questions in the set",
  wording: "the wording",
};

function Marked({ other, text }: { other: string; text: string }) {
  return diffWords(text, other).map((run, index) => (
    <span key={index}>
      {index > 0 ? " " : null}
      {run.differs ? <mark className={styles.differs}>{run.text}</mark> : run.text}
    </span>
  ));
}

function CompareCard({ body, label, number, options, other }: {
  body: string;
  label: string;
  number?: string;
  options: string[];
  other?: { body: string; options: string[] };
}) {
  return (
    <section className={styles.compareCard}>
      <div className={styles.compareHead}>
        <span className={styles.lab}>{label}</span>
        {number ? <span className={styles.compareSub}>{number}</span> : null}
      </div>
      <p className={styles.compareBody}>{other ? <Marked other={other.body} text={body} /> : body}</p>
      <div className={styles.compareOptions}>
        {options.map((text, index) => (
          <div className={styles.compareOption} key={index}>
            <b>{letterFor(index)}</b>
            <span>{other ? <Marked other={other.options[index] ?? ""} text={text} /> : text}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

// A possible duplicate: this paper's text beside the other one, what differs
// marked, and one yes-or-no answer saved as the item's decision.
function DuplicateFix({
  data,
  onCommit,
  onLeave,
  parsed,
}: {
  data: PaperData;
  onCommit: CommitFix;
  onLeave: () => void;
  parsed: StagedQuestion;
}) {
  const verdict = parsed.duplicate;
  const candidates = verdict?.kind === "possible" ? verdict.candidates : [];
  const banks = candidates.flatMap((candidate) => (candidate.source === "bank" ? [candidate] : []));
  const [candidateId, setCandidateId] = useState<number | null>(null);
  const bank = banks.find((entry) => entry.questionId === candidateId) ?? banks[0];
  // None in the bank: it resembles a question earlier in this paper.
  const first = candidates[0];
  const earlier = !bank && first?.source === "paper" ? data.items.find((entry) => entry.position === first.position)?.parsed : null;
  const isSet = parsed.type === "di_stimulus";
  const theirs = bank
    ? { body: data.bankTexts[bank.questionId] ?? "", options: data.bankOptions[bank.questionId] ?? [] }
    : earlier
      ? { body: earlier.body, options: earlier.options }
      : undefined;
  const differs: Difference[] = bank ? (bank.differs ?? (bank.sameText ? [] : ["wording"])) : [];
  const wordingDiffers = differs.includes("wording") || differs.includes("options");

  return (
    <>
      <div className={styles.compareGrid}>
        <CompareCard body={parsed.body} label="In this paper" options={parsed.options} other={theirs} />
        {theirs ? (
          <CompareCard
            body={theirs.body}
            label={bank ? "In the bank" : "Earlier in this paper"}
            number={bank ? formatQuestionId(bank.questionId) : undefined}
            options={theirs.options}
            other={{ body: parsed.body, options: parsed.options }}
          />
        ) : null}
      </div>
      {differs.length > 0 ? <p className={styles.note}>Not the same: {differs.map((entry) => differenceText[entry]).join(", ")}.</p> : null}
      {banks.length > 1 ? (
        <div className={styles.candidateRow}>
          <span className={styles.candidateLabel}>Compare with</span>
          <div aria-label="Compare with" className={styles.candidatePicker} role="radiogroup">
            {banks.map((entry) => (
              <button
                aria-checked={bank?.questionId === entry.questionId}
                className={`${styles.candidate} ${bank?.questionId === entry.questionId ? styles.candidateOn : ""}`}
                key={entry.questionId}
                onClick={() => setCandidateId(entry.questionId)}
                role="radio"
                type="button"
              >
                {formatQuestionId(entry.questionId)}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className={styles.decision}>
        <p className={styles.ask}>{isSet ? "Is this the same set?" : "Is this the same question?"}</p>
        <div className="form-actions">
          {bank ? (
            <Button onClick={() => onCommit({ decision: { kind: "link", questionId: bank.questionId } })}>Yes, use the bank&apos;s</Button>
          ) : earlier ? (
            <Button onClick={onLeave}>Yes, leave this one out</Button>
          ) : null}
          <Button onClick={() => onCommit({ decision: { kind: "add" } })} variant="secondary">No, add as new</Button>
          {bank && wordingDiffers && !isSet && parsed.parentPosition === null ? (
            <Button onClick={() => onCommit({ decision: { kind: "into", questionId: bank.questionId } })} variant="ghost">
              Update the bank&apos;s copy
            </Button>
          ) : null}
        </div>
      </div>
      <FixFooter onLeave={onLeave} />
    </>
  );
}

type FigureMode =
  | { kind: "added"; path: string; previewUrl: string }
  | { kind: "idle" }
  | { kind: "kept" }
  | { kind: "uploading" };

// A missing figure: the spot where the picture goes, uploaded through the same
// browser-to-Storage path the editor's ImageField uses, or kept as it is.
function FigureFix({
  data,
  flag,
  item,
  onCommit,
  onLeave,
  orgId,
  parsed,
}: {
  data: PaperData;
  flag: PaperFlag;
  item: PaperItem;
  onCommit: CommitFix;
  onLeave: () => void;
  orgId: number;
  parsed: StagedQuestion;
}) {
  const [mode, setMode] = useState<FigureMode>({ kind: "idle" });
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const committed = useRef(false);
  const pendingRef = useRef<string | null>(null);
  const previewRef = useRef<string | null>(null);
  const inSolution = /in the solution/i.test(flag.reason);
  const currentImages = inSolution ? (parsed.solutionImages ?? []) : (parsed.images ?? []);
  pendingRef.current = mode.kind === "added" ? mode.path : null;
  previewRef.current = mode.kind === "added" ? mode.previewUrl : null;

  useEffect(
    () => () => {
      if (committed.current) return;
      if (pendingRef.current) {
        void createBrowserSupabaseClient().storage.from(questionImagesBucket).remove([pendingRef.current]);
      }
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );

  async function upload(file: File) {
    setError(null);
    if (currentImages.length >= maxImages) {
      setError(`A question can carry at most ${maxImages} images.`);
      return;
    }
    const rejection = describeImageRejection(file);
    if (rejection) {
      setError(rejection);
      return;
    }
    setMode({ kind: "uploading" });
    try {
      const supabase = createBrowserSupabaseClient();
      const path = buildQuestionImagePath({ objectId: crypto.randomUUID(), orgId, type: file.type });
      const { error: uploadError } = await supabase.storage.from(questionImagesBucket).upload(path, file, {
        contentType: file.type,
        upsert: false,
      });
      if (uploadError) {
        setError(`The image could not be uploaded: ${uploadError.message}`);
        setMode({ kind: "idle" });
        return;
      }
      setMode({ kind: "added", path, previewUrl: URL.createObjectURL(file) });
    } catch (uploadError) {
      setError(uploadError instanceof Error ? `The image could not be uploaded: ${uploadError.message}` : "The image could not be uploaded.");
      setMode({ kind: "idle" });
    }
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (file) void upload(file);
  }

  function removePending(reset: boolean) {
    if (mode.kind !== "added") return;
    pendingRef.current = null;
    previewRef.current = null;
    URL.revokeObjectURL(mode.previewUrl);
    void createBrowserSupabaseClient().storage.from(questionImagesBucket).remove([mode.path]);
    if (reset) setMode({ kind: "idle" });
  }

  const ready = mode.kind === "added" || mode.kind === "kept";

  function saveNext() {
    if (!ready) return;
    committed.current = true;
    if (mode.kind === "added") {
      const nextParsed = inSolution
        ? { ...parsed, solutionImages: [...currentImages, mode.path] }
        : { ...parsed, images: [...currentImages, mode.path] };
      onCommit({ parsed: nextParsed, pictureChecked: true, seen: true }, { [mode.path]: mode.previewUrl });
    } else {
      onCommit({ pictureChecked: true, seen: true });
    }
  }

  function leave() {
    removePending(false);
    committed.current = true;
    onLeave();
  }

  const notice = figureNotice(flag.reason);
  let pictureArea: ReactNode;
  if (mode.kind === "added") {
    pictureArea = (
      <div className={styles.addedBox}>
        {/* eslint-disable-next-line @next/next/no-img-element -- local preview of the uploaded picture */}
        <img alt="Picture added for this question" className={styles.previewImage} src={mode.previewUrl} />
        <div className={styles.addedFooter}>
          <span className={styles.mutedText}>Picture added. Press Save to keep it, or you will have to add it again.</span>
          <button className={styles.linkButton} onClick={() => removePending(true)} type="button">
            Remove
          </button>
        </div>
      </div>
    );
  } else if (mode.kind === "kept") {
    pictureArea = (
      <p className={styles.note}>
        <CheckIcon />
        Kept as it is: the question shows without a picture.
        <span className={styles.contextSpacer} />
        <button className={styles.linkButton} onClick={() => setMode({ kind: "idle" })} type="button">
          Undo
        </button>
      </p>
    );
  } else {
    pictureArea = (
      <div className={styles.spot}>
        <span aria-hidden="true" className={styles.spotIcon}>
          <ImageIcon />
        </span>
        <div className={styles.spotText}>
          <b className={styles.spotTitle}>{notice}</b>
        </div>
        <div className={styles.spotActions}>
          <Button
            className={styles.smallButton}
            disabled={mode.kind === "uploading"}
            onClick={() => fileInput.current?.click()}
          >
            <UploadIcon />
            {mode.kind === "uploading" ? "Uploading…" : "Add picture"}
          </Button>
          <Button
            className={styles.smallButton}
            disabled={mode.kind === "uploading"}
            onClick={() => {
              setError(null);
              setMode({ kind: "kept" });
            }}
            variant="secondary"
          >
            Keep as it is
          </Button>
        </div>
        <input
          accept={questionImageTypes.join(",")}
          className="visually-hidden"
          onChange={onFileChange}
          ref={fileInput}
          type="file"
        />
      </div>
    );
  }

  return (
    <>
      <StudentQuestion data={data} item={item} middle={pictureArea}>
        <ReadOnlyAnswer parsed={parsed} />
      </StudentQuestion>
      {error ? (
        <p className={styles.uploadError} role="alert">
          {error}
        </p>
      ) : null}
      <FixFooter onLeave={leave} save={{ disabled: !ready, onClick: saveNext }} />
    </>
  );
}

function FigureTargetFields({
  data,
  inSolution,
  onInSolution,
  onPosition,
  position,
}: {
  data: PaperData;
  inSolution: boolean;
  onInSolution: (value: boolean) => void;
  onPosition: (value: number | null) => void;
  position: number | null;
}) {
  const questions = pendingItems(orderedItems(data)).filter((item) => item.parsed !== null);
  const labels = currentLabels(data);
  return (
    <>
      <label className={`field ${styles.placeField}`}>
        <span>Which question does it belong to?</span>
        <select
          className="input"
          onChange={(event) => onPosition(event.target.value === "" ? null : Number(event.target.value))}
          value={position ?? ""}
        >
          <option disabled value="">
            Choose a question
          </option>
          {questions.map((item) => (
            <option key={item.position} value={item.position}>
              {labels.get(item.position) ?? item.label}
            </option>
          ))}
        </select>
      </label>
      <div aria-label="Where the picture goes" className={styles.choices} role="radiogroup">
        <button
          aria-checked={!inSolution}
          className={`${styles.choice} ${!inSolution ? styles.choiceOn : ""}`}
          onClick={() => onInSolution(false)}
          role="radio"
          type="button"
        >
          <span aria-hidden="true" className={styles.ring} />
          <span className={styles.choiceText}>
            <span className={styles.choiceTitle}>In the question</span>
          </span>
        </button>
        <button
          aria-checked={inSolution}
          className={`${styles.choice} ${inSolution ? styles.choiceOn : ""}`}
          onClick={() => onInSolution(true)}
          role="radio"
          type="button"
        >
          <span aria-hidden="true" className={styles.ring} />
          <span className={styles.choiceText}>
            <span className={styles.choiceTitle}>In the solution</span>
          </span>
        </button>
      </div>
    </>
  );
}

// A picture the paper held but no question named: place it on a question (or
// its solution) or mark it not needed.
function LooseFigureFix({
  data,
  figure,
  onChange,
}: {
  data: PaperData;
  figure: { n: number; path: string };
  onChange: (data: PaperData) => void;
}) {
  const [position, setPosition] = useState<number | null>(null);
  const [inSolution, setInSolution] = useState(false);
  const url = data.imageUrls[figure.path];

  function place() {
    if (position === null) return;
    onChange(placeFigure(data, figure.n, position, inSolution));
  }

  function dismiss() {
    onChange(dismissFigure(data, figure.n));
  }

  return (
    <div className={styles.editor}>
      <div className={styles.context}>
        <p className={styles.contextTitle}>Figure {figure.n} was not placed on a question</p>
        <span className={styles.kindTag}>Picture not placed</span>
      </div>
      <div className={styles.placePanel}>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- signed Storage URL, not optimisable
          <img alt={`Figure ${figure.n}`} className={styles.looseFigure} src={url} />
        ) : null}
        <FigureTargetFields
          data={data}
          inSolution={inSolution}
          onInSolution={setInSolution}
          onPosition={setPosition}
          position={position}
        />
      </div>
      <FixFooter
       
        leaveLabel="Not needed"
        onLeave={dismiss}
        save={{ disabled: position === null, onClick: place }}
        saveLabel="Place it"
      />
    </div>
  );
}

// A picture the logic placed on a question by its position in the paper: the
// admin confirms it or moves it.
function PlacedFigureFix({
  data,
  flag,
  item,
  onChange,
  onCommit,
  onLeave,
  parsed,
}: {
  data: PaperData;
  flag: PaperFlag;
  item: PaperItem;
  onChange: (data: PaperData) => void;
  onCommit: CommitFix;
  onLeave: () => void;
  parsed: StagedQuestion;
}) {
  const [moving, setMoving] = useState(false);
  const [position, setPosition] = useState<number | null>(null);
  const [inSolution, setInSolution] = useState(false);
  const figureNumber = placedFigureNumber(flag.reason);
  const source = figureNumber !== null ? parsed.placedFrom?.[figureNumber] : undefined;
  const sourceItem = source ? data.items.find((entry) => entry.position === source.position) : undefined;
  const sourceParsed = sourceItem?.parsed ?? null;
  const sourceLabel = sourceParsed
    ? `${questionPositionLabels(orderedItems(data)).get(sourceParsed) ?? sourceItem?.label ?? "Previous question"}${source?.inSolution ? " · solution" : ""}`
    : null;
  const sourceImages = sourceParsed
    ? imageUrls(data, [
        ...sourceParsed.images,
        ...(source?.inSolution ? (sourceParsed.solutionImages ?? []) : []),
      ])
    : [];

  function move() {
    if (figureNumber === null || position === null) return;
    onChange(movePlacedFigure(data, figureNumber, item.position, position, inSolution));
  }

  function moveBack() {
    if (figureNumber === null || !source) return;
    onChange(movePlacedFigure(data, figureNumber, item.position, source.position, source.inSolution === true));
  }

  return (
    <>
      <StudentQuestion data={data} item={item}>
        <ReadOnlyAnswer parsed={parsed} />
      </StudentQuestion>
      <div className={styles.problemNotice}>
        <span>{flag.reason}</span>
        <div className={styles.spotActions}>
          {figureNumber !== null ? (
            <Button className={styles.smallButton} onClick={() => setMoving((value) => !value)} variant="secondary">
              {moving ? "Cancel" : "Move"}
            </Button>
          ) : null}
          <Button className={styles.smallButton} onClick={() => onCommit({ pictureChecked: true, seen: true })}>
            Looks right
          </Button>
        </div>
      </div>
      {source && sourceParsed && sourceLabel && figureNumber !== null ? (
        <aside aria-label="Where the AI originally put this picture" className={styles.movedFrom}>
          <div className={styles.movedFromHead}>
            <span className={styles.movedFromLabel}>
              AI had placed it on <b>{sourceLabel}</b>
            </span>
            <Button className={styles.smallButton} onClick={moveBack} variant="secondary">
              Move it back there
            </Button>
          </div>
          {sourceParsed.body ? <p className={styles.movedFromBody}>{sourceParsed.body}</p> : null}
          {sourceImages.length > 0 ? (
            <div className={styles.movedFromImages}>
              {sourceImages.map((url) => (
                // eslint-disable-next-line @next/next/no-img-element -- signed Storage URL, not optimisable
                <img alt={sourceLabel} className={styles.movedFromThumb} key={url} src={url} />
              ))}
            </div>
          ) : null}
        </aside>
      ) : null}
      {moving && figureNumber !== null ? (
        <div className={styles.placePanel}>
          <FigureTargetFields
            data={data}
            inSolution={inSolution}
            onInSolution={setInSolution}
            onPosition={setPosition}
            position={position}
          />
          <div className={styles.placeActions}>
            <Button disabled={position === null} onClick={move}>
              Move picture
            </Button>
          </div>
        </div>
      ) : null}
      <FixFooter onLeave={onLeave} />
    </>
  );
}

// Any other problem (a typed answer left blank, a missing topic, and so on)
// has no quick control here: the existing full editor is where it is fixed.
function FallbackFix({
  data,
  flag,
  item,
  onLeave,
  onOpenEditor,
  parsed,
}: {
  data: PaperData;
  flag: PaperFlag;
  item: PaperItem;
  onLeave: () => void;
  onOpenEditor: () => void;
  parsed: StagedQuestion;
}) {
  return (
    <>
      <StudentQuestion data={data} item={item}>
        <ReadOnlyAnswer parsed={parsed} />
      </StudentQuestion>
      <div className={styles.problemNotice}>
        <span>{flag.reason}</span>
        <Button className={styles.smallButton} onClick={onOpenEditor} variant="secondary">
          Open the editor
        </Button>
      </div>
      <FixFooter onLeave={onLeave} save={{ disabled: true, onClick: noop }} />
    </>
  );
}

// What the automatic check found different from the paper. The original is
// beside it, so the admin either corrects the import or says it is right.
function CheckFix({
  data,
  item,
  onCommit,
  onLeave,
  onOpenEditor,
  parsed,
}: {
  data: PaperData;
  item: PaperItem;
  onCommit: CommitFix;
  onLeave: () => void;
  onOpenEditor: () => void;
  parsed: StagedQuestion;
}) {
  const findings = paperFindings(item, data).filter((finding) => finding.level === "needs" && !(finding.picture && item.pictureChecked));
  return (
    <>
      <StudentQuestion data={data} item={item}>
        <ReadOnlyAnswer parsed={parsed} />
      </StudentQuestion>
      <div className={styles.problemNotice}>
        <ul className={styles.findings}>
          {findings.map((finding) => <li key={finding.text}>{finding.text}</li>)}
        </ul>
        <div className={styles.spotActions}>
          <Button className={styles.smallButton} onClick={onOpenEditor} variant="secondary">
            Correct it
          </Button>
          <Button className={styles.smallButton} onClick={() => onCommit({ checked: true, seen: true })}>
            Looks right
          </Button>
        </div>
      </div>
      <FixFooter onLeave={onLeave} />
    </>
  );
}

function UnreadableFix({ onLeave }: { onLeave: () => void }) {
  return (
    <>
      <p className={styles.unreadable}>This entry could not be read as a question, so it can only be left out.</p>
      <FixFooter onLeave={onLeave} save={{ disabled: true, onClick: noop }} />
    </>
  );
}

function FixEditor({
  data,
  flag,
  item,
  onChange,
  orgId,
}: {
  data: PaperData;
  flag: PaperFlag;
  item: PaperItem;
  onChange: (data: PaperData) => void;
  orgId: number;
}) {
  const [fullEdit, setFullEdit] = useState(false);
  const parsed = item.parsed;
  const label = currentLabels(data).get(item.position) ?? item.label;
  const heading = labelParts(label);
  const numberNote = paperNumberNote(item, label);
  const canEdit = parsed !== null && flag.kind !== "unreadable";

  const commit: CommitFix = (patch, extraImageUrls) => {
    const decision = patch.decision;
    const updated = decision?.kind === "link" ? linkToBank(data, item.position, decision.questionId) : updateItem(data, item.position, patch);
    onChange(extraImageUrls ? { ...updated, imageUrls: { ...updated.imageUrls, ...extraImageUrls } } : updated);
  };
  const leaveOut = () => commit({ skipped: true });

  let body: ReactNode;
  if (fullEdit && parsed) {
    body = (
      <>
        <PaperQuestionForm
          data={data}
          item={item}
          onChange={(next) => {
            let updated = next;
            if (flag.kind === "decision" && !item.decision) {
              updated = updateItem(updated, item.position, { decision: { kind: "add" } });
            }
            if (flag.kind === "placed" || flag.kind === "figure") {
              updated = updateItem(updated, item.position, { pictureChecked: true });
            }
            if (flag.kind === "check") updated = updateItem(updated, item.position, { checked: true });
            setFullEdit(false);
            onChange(updated);
          }}
          orgId={orgId}
        />
        <FixFooter onLeave={leaveOut} />
      </>
    );
  } else if (flag.kind === "unreadable") {
    body = <UnreadableFix onLeave={leaveOut} />;
  } else if (flag.kind === "decision" && parsed) {
    body = <DuplicateFix data={data} onCommit={commit} onLeave={leaveOut} parsed={parsed} />;
  } else if (flag.kind === "placed" && parsed) {
    body = (
      <PlacedFigureFix
       
        data={data}
        flag={flag}
        item={item}
        onChange={onChange}
        onCommit={commit}
        onLeave={leaveOut}
        parsed={parsed}
      />
    );
  } else if (flag.kind === "figure" && parsed) {
    body = (
      <FigureFix
       
        data={data}
        flag={flag}
        item={item}
        onCommit={commit}
        onLeave={leaveOut}
        orgId={orgId}
        parsed={parsed}
      />
    );
  } else if (flag.kind === "check" && parsed) {
    body = <CheckFix data={data} item={item} onCommit={commit} onLeave={leaveOut} onOpenEditor={() => setFullEdit(true)} parsed={parsed} />;
  } else if (parsed && isChoice(parsed) && validAnswers(parsed).length === 0) {
    body = <AnswerFix data={data} item={item} onCommit={commit} onLeave={leaveOut} parsed={parsed} />;
  } else if (parsed) {
    body = (
      <FallbackFix
       
        data={data}
        flag={flag}
        item={item}
        onLeave={leaveOut}
        onOpenEditor={() => setFullEdit(true)}
        parsed={parsed}
      />
    );
  } else {
    body = null;
  }

  return (
    <div className={styles.editor}>
      <div className={styles.context}>
        <p className={styles.contextTitle}>{heading.title}</p>
        {heading.overall ? <span className={styles.overall}>{heading.overall}</span> : null}
        {numberNote ? <span className={styles.overall}>{numberNote}</span> : null}
        <span className={styles.kindTag}>
          {flagKindLabel(flag, parsed)}
        </span>
        <span className={styles.contextSpacer} />
        {canEdit ? (
          <button className={styles.editLink} onClick={() => setFullEdit((value) => !value)} type="button">
            {fullEdit ? "Back to quick fix" : "Edit everything"}
          </button>
        ) : null}
      </div>
      {body}
    </div>
  );
}

export function PaperFix({
  data,
  onChange,
  orgId,
  position,
}: {
  data: PaperData;
  onChange: (data: PaperData) => void;
  orgId: number;
  // A question's position, or minus the number of a picture not placed.
  position: number;
}) {
  const current = paperFlags(data, orgId).find(({ item }) => item.position === position);
  const figure = position < 0 ? looseFigures(data).find(({ n }) => n === -position) : undefined;
  return (
    <div className={styles.fix}>
      {current ? (
        <FixEditor
          data={data}
          flag={current.flag}
          item={current.item}
          key={`${position}-${current.flag.kind}-${current.flag.reason}`}
          onChange={onChange}
          orgId={orgId}
        />
      ) : figure ? (
        <LooseFigureFix data={data} figure={figure} key={`figure-${figure.n}`} onChange={onChange} />
      ) : null}
    </div>
  );
}
