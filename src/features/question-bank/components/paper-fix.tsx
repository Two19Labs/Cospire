"use client";

import { useState } from "react";

import { Button } from "@/shared/ui";

import { matchSection, stagedToFormValues } from "../import-review";
import { draftToFormValues, readQuestionForm, type QuestionEditorState, initialQuestionEditorState } from "../question-form";
import {
  duplicateReason,
  paperFlags,
  updateItem,
  type PaperData,
  type PaperItem,
} from "../paper-import";
import { formatQuestionId } from "../question-id";
import { validateQuestion } from "../question-input";
import type { QuestionSection } from "../queries/list-sections";
import { QuestionEditor } from "./question-editor";
import styles from "./paper-import.module.css";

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
  submitLabel = "Save and continue",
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
    const sectionId = parent ? parent.sectionId || 1 : draft.sectionId;
    const { problems } = validateQuestion({ ...draft, parentId: parent ? 1 : null, sectionId: sectionId || null, type: parsed.type }, orgId);
    if (problems.length > 0) {
      setState({ problems, values: draftToFormValues(draft) });
      return;
    }
    setState(initialQuestionEditorState);
    onChange(
      updateItem(data, item.position, {
        parsed: {
          ...parsed,
          accepted: draft.accepted,
          body: draft.body,
          correctOptions: draft.correctOptions,
          difficulty: draft.difficulty,
          images: draft.images,
          marks: draft.marks,
          options: draft.options,
          sectionName: parent ? parsed.sectionName : sections.find((section) => section.id === sectionId)?.name ?? parsed.sectionName,
          solution: draft.solution,
          solutionImages: draft.solutionImages,
          tolerance: draft.tolerance,
          topic: draft.topic,
        },
        seen: true,
      }),
    );
  }

  return (
    <QuestionEditor
      cancel={cancel}
      formAction={save}
      imageUrls={data.imageUrls}
      initialValues={stagedToFormValues(parsed, matchSection(parsed.sectionName, sections))}
      key={`${item.position}-${parsed.body.length}`}
      orgId={orgId}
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

// The decision a possible duplicate needs, with the bank's own text beside it.
function DuplicateChoice({ data, item, onChange }: { data: PaperData; item: PaperItem; onChange: (data: PaperData) => void }) {
  const verdict = item.parsed?.duplicate;
  if (verdict?.kind !== "possible" || !item.parsed) return null;
  const set = item.parsed.type === "di_stimulus";
  const decide = (decision: PaperItem["decision"]) => onChange(updateItem(data, item.position, { decision }));
  const banks = verdict.candidates.flatMap((candidate) => (candidate.source === "bank" ? [candidate] : []));
  return (
    <div className={styles.decision}>
      <div>
        <p className="k">In this paper</p>
        <p className="question-text">{item.parsed.body}</p>
      </div>
      {banks.map((candidate) => (
        <div key={candidate.questionId}>
          <p className="k">
            {formatQuestionId(candidate.questionId)} in the bank · {Math.round(candidate.similarity * 100)}% similar
            {candidate.sameText ? ", identical wording" : ""}
          </p>
          <p className="question-text">{data.bankTexts[candidate.questionId] ?? ""}</p>
          <div className="form-actions">
            <Button onClick={() => decide({ kind: "link", questionId: candidate.questionId })} variant="secondary">
              {set ? "Same set: link to it" : "Same question: link to it"}
            </Button>
            {set || item.parsed?.parentPosition !== null ? null : (
              <Button onClick={() => decide({ kind: "into", questionId: candidate.questionId })} variant="secondary">
                Save as a corrected version of it
              </Button>
            )}
          </div>
        </div>
      ))}
      <div className="form-actions">
        <Button onClick={() => decide({ kind: "add" })}>{set ? "A different set: add it" : "A different question: add it"}</Button>
        <Button onClick={() => onChange(updateItem(data, item.position, { skipped: true }))} variant="ghost">
          Leave it out
        </Button>
      </div>
    </div>
  );
}

// The flagged step's body: every question that needs the admin in one list with
// a jump to each, then the question at the top of it to fix.
export function PaperFix({
  data,
  onChange,
  orgId,
  position,
}: {
  data: PaperData;
  onChange: (data: PaperData) => void;
  orgId: number;
  position: number;
}) {
  const flagged = paperFlags(data, orgId);
  const current = flagged.find(({ item }) => item.position === position);
  if (!current) return null;
  const { flag, item } = current;
  const leave = () => onChange(updateItem(data, item.position, { skipped: true }));

  return (
    <div className={styles.fix}>
      {flagged.length > 1 ? (
        <nav aria-label="Questions that need you" className={styles.queue}>
          <p className="k">{flagged.length} questions need you</p>
          <ul>
            {flagged.map(({ flag: other, item: entry }) => (
              <li key={entry.position}>
                <button
                  aria-current={entry.position === position ? "true" : undefined}
                  className={styles.jump}
                  onClick={() => onChange({ ...data, focus: entry.position })}
                  type="button"
                >
                  {entry.label}
                </button>
                <span className="muted"> · {other.reason}</span>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      {flag.kind === "unreadable" ? (
        <div className="form-actions">
          <Button onClick={leave}>Leave it out</Button>
        </div>
      ) : flag.kind === "decision" ? (
        <DuplicateChoice data={data} item={item} onChange={onChange} />
      ) : (
        <PaperQuestionForm
          cancel={
            <>
              {flag.kind === "figure" ? (
                <Button onClick={() => onChange(updateItem(data, item.position, { seen: true }))} variant="secondary">
                  Keep it as it is
                </Button>
              ) : null}
              <Button onClick={leave} variant="ghost">
                Leave it out
              </Button>
            </>
          }
          data={data}
          item={item}
          onChange={onChange}
          orgId={orgId}
        />
      )}
      {flag.kind === "decision" ? <p className="muted">{duplicateReason(item)}</p> : null}
    </div>
  );
}
