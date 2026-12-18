"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";

import { ItemTypeIcon } from "@/features/curriculum/components/item-type-icon";
import { CopyButton, SubmitButton, Toast } from "@/shared/ui";

import { askGeminiAction, previewQuestionImportAction, stageQuestionImportAction } from "../actions/import-actions";
import { figurePlacement } from "../import-review";
import type { ImportedItem } from "../import-spec";
import { importDiscardedToast } from "../import-messages";
import { initialQuestionImportState } from "../import-state";
import { questionTypeLabels } from "../question-input";
import type { ImportBatchSummary } from "../queries/list-imports";
import { WordUploadField, type ExtractedPaper } from "./word-upload-field";
import { ImportSteps } from "./import-steps";
import styles from "./import-flow.module.css";
import { PendingOverlay } from "./pending-overlay";

// Import questions (v9 a-import): open a Word file, and then either let the
// platform read it or copy the prompt into a model by hand.
//
// **The platform chooses which, on the owner's design of 2026-09-23.** A paper
// with no pictures is text, and text costs nothing to copy and paste, so that
// path stays as it was. A paper with pictures is where a model earns its fee,
// because the pictures go with the text and the markers place them exactly.
//
// The routing is automatic; the *sending* is one click. An API call spends the
// Client's money, so it is not made because a file was selected.
//
// Whichever path runs, the answer lands in the same box, and staging, review and
// approval are the code that was already there.
//
// v9's bar has three steps. Opening the file is the first, reading it is the
// second, and the third is review: checking what was read and sending it comes
// first, the review screen is where it is approved.

const toasts = { discarded: importDiscardedToast };

function preview(text: string): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > 140 ? `${flat.slice(0, 137)}…` : flat;
}

function ItemSummary({ item }: { item: ImportedItem }) {
  const parsed = item.parsed;
  const images = parsed?.images ?? [];
  const meta = parsed
    ? [
        questionTypeLabels[parsed.type] + (parsed.parentPosition !== null ? ` · part of set ${parsed.parentPosition + 1}` : ""),
        parsed.sectionName,
        parsed.topic,
        images.length > 0 ? `${images.length === 1 ? "1 figure" : `${images.length} figures`} attached` : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  return (
    <li className="row">
      <div className="grow">
        <span className="t">
          {item.position + 1}.{" "}
          {parsed ? preview(parsed.body) || <em className={styles.muted}>(figure only)</em> : "Could not be read as a question"}
        </span>
        {meta ? <p className="s">{meta}</p> : null}
        {item.problems.length > 0 ? (
          <ul className={styles.problem}>
            {item.problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        ) : null}
        {parsed && parsed.notes.length > 0 ? (
          <ul className={styles.notes}>
            {parsed.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </li>
  );
}

// The figure map travels on every post that needs it, so each is resolved by the
// same server code. One hidden input per figure, which is what a form can carry
// without inventing an encoding.
function FigureInputs({ figurePaths }: { figurePaths: Record<number, string> }) {
  return (
    <>
      {Object.entries(figurePaths).map(([n, path]) => (
        <input key={n} name="figures" type="hidden" value={`${n}:${path}`} />
      ))}
    </>
  );
}

// The paper-wide choices, made once at the last step and applied at staging
// (D20): a document never mixes sections, so its section is chosen once, and a
// paper that grades no questions takes one difficulty for all of them, which
// the review can still change question by question.
function PaperSettings({ defaultMarks, sections }: { defaultMarks: string; sections: Array<{ id: number; name: string }> }) {
  return (
    <div className={styles.f2}>
      <label className="field">
        <span className="field__label">This paper&apos;s section</span>
        <select className="input" defaultValue="" name="paperSection">
          <option value="">Mixed: read each question&apos;s section from the paper</option>
          {sections.map((section) => (
            <option key={section.id} value={section.name}>
              All questions are {section.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field__label">Difficulty, where the paper gives none</span>
        <select className="input" defaultValue="" name="defaultDifficulty">
          <option value="">Leave it to the model, or to me on review</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
      </label>
      <label className="field">
        <span className="field__label">Marks per correct answer</span>
        <input className="input" defaultValue={defaultMarks} inputMode="decimal" name="defaultMarks" placeholder="e.g. 1" />
        <span className="field__hint">Used where the paper states none. A mock built from it can still set its own.</span>
      </label>
    </div>
  );
}

function Problems({ problems }: { problems: string[] }) {
  if (problems.length === 0) return null;
  return (
    <div className="notice notice--error" role="alert">
      <ul>
        {problems.map((problem) => (
          <li key={problem}>{problem}</li>
        ))}
      </ul>
    </div>
  );
}

type QuestionImportScreenProps = Parameters<typeof ImportScreenRound>[0];

// "Start again" remounts the round under a new key, which resets every piece of
// state at once (walkthrough 3a: a link to the same URL kept the old paper).
// A restart always begins at step 1, so `?paste=1` applies to the first round only.
export function QuestionImportScreen(props: Omit<QuestionImportScreenProps, "onStartAgain">) {
  const [round, setRound] = useState(0);
  const router = useRouter();
  const startHref = props.buildMock ? "/admin/mocks/import-paper" : "/admin/questions/import";
  return (
    <ImportScreenRound
      {...props}
      key={round}
      onStartAgain={() => {
        setRound((n) => n + 1);
        router.replace(startHref);
      }}
      startManual={round === 0 ? props.startManual : false}
    />
  );
}

function ImportScreenRound({
  batches,
  buildMock = false,
  linkRoundId = null,
  modelAvailable,
  modelLabel,
  orgId,
  prompt,
  sections,
  startManual = false,
  onStartAgain,
}: {
  batches: ImportBatchSummary[];
  // Opened from Mock tests (D7): the review offers to build a mock from the
  // paper once every question is decided.
  buildMock?: boolean;
  // Opened from an ARS aptitude round (D8): the mock built at the end links
  // itself to this round. Only with `buildMock`.
  linkRoundId?: number | null;
  // Whether the server holds a model key, and what to call the service. No key
  // ever comes near this component -- only whether there is one.
  modelAvailable: boolean;
  modelLabel: string;
  orgId: number;
  prompt: string;
  sections: Array<{ id: number; name: string }>;
  // `?paste=1`: start at step 2 without a Word file. A link rather than a
  // button, so the paste route works with scripting off, like every screen here.
  startManual?: boolean;
  onStartAgain: () => void;
}) {
  const [state, previewAction] = useActionState(previewQuestionImportAction, initialQuestionImportState);
  const [geminiState, geminiAction] = useActionState(askGeminiAction, initialQuestionImportState);
  const [stageState, stageAction] = useActionState(stageQuestionImportAction, initialQuestionImportState);
  const [paper, setPaper] = useState<ExtractedPaper | null>(null);
  // "Paste a model's answer without a Word file": the old step 2 for anyone who
  // attaches the paper to a model themselves.
  const manual = startManual;
  // Which path last ran. Set when the form is submitted, so the two results
  // cannot fight over which one is showing.
  const [source, setSource] = useState<"gemini" | "paste">("paste");

  const active = source === "gemini" ? geminiState : state;
  const items = active.items;
  const problems = stageState.problems.length > 0 ? stageState.problems : active.problems;
  const withProblems = items?.filter((item) => item.problems.length > 0).length ?? 0;

  const figurePaths = paper?.figurePaths ?? {};
  const attached = Object.keys(figurePaths).length;
  const placement = items ? figurePlacement(items, figurePaths) : null;
  const hasPictures = attached > 0;
  const useModel = modelAvailable && hasPictures;
  const usage = geminiState.usage;
  const step: 1 | 2 | 3 = items ? 3 : paper || manual ? 2 : 1;

  const startHref = buildMock ? "/admin/mocks/import-paper" : "/admin/questions/import";

  // Starting over is a way out, not a step: a quiet button beside the main one.
  const startAgain = (
    <button className="button button--ghost" onClick={onStartAgain} type="button">
      Start again
    </button>
  );

  // The prompt and the paste box. Always reachable (D9): when the platform can
  // read the paper itself this sits behind a disclosure, never removed, because
  // the model path can fail and the admin must not be stranded.
  const byHand = (
    <div className={styles.frm}>
      {/* One button and one line (owner, 2026-10-20): nobody needs to read the
          prompt, and the separate prompt/text copies were clutter. */}
      <p className={styles.muted}>
        {paper
          ? `Copy, paste into any model, then paste its whole answer below.${attached > 0 ? " Keep the [[figure:N]] markers as they are." : ""}`
          : "Copy the prompt into any model with the paper attached, then paste its whole answer below."}
      </p>
      <div className={styles.actions}>
        <CopyButton label={paper ? "Copy prompt and paper" : "Copy the prompt"} text={paper ? `${prompt}

${paper.text}` : prompt} variant="primary" />
      </div>
      <form action={previewAction} className={styles.frm} onSubmit={() => setSource("paste")}>
        <FigureInputs figurePaths={figurePaths} />
        <input name="documentName" type="hidden" value={paper?.documentName ?? ""} />
        <label className="field">
          <span className="field__label">The model&apos;s answer</span>
          <textarea className="input input--area input--code" defaultValue={active.pasted} key={active.pasted.slice(0, 40)} name="pasted" rows={10} />
        </label>
        <div className={styles.actions}>
          <SubmitButton pendingLabel="Reading…">Read it</SubmitButton>
          {startAgain}
        </div>
      </form>
    </div>
  );

  return (
    <>
      <Toast messages={toasts} />
      <ImportSteps current={step} />

      {step === 1 ? (
        <div className={styles.card}>
          <div className={styles.frm}>
            <WordUploadField onExtracted={setPaper} orgId={orgId} />
            <p className={`${styles.small} ${styles.muted}`}>
              No file?{" "}
              <Link
                className={styles.link}
                href={`${startHref}?paste=1${buildMock && linkRoundId ? `&round=${linkRoundId}` : ""}`}
              >
                Paste a model&apos;s answer instead
              </Link>
            </p>
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div className={styles.card}>
          <div className={styles.frm}>
            {paper ? (
              <div className="row">
                <ItemTypeIcon type="document" />
                <div className="grow">
                  <span className="t">{paper.documentName || "The paper"}</span>
                  <p className="s">
                    {attached === 0
                      ? paper.figureCount === 0
                        ? "No pictures in it."
                        : `${paper.figureCount} figures found, none of which could be taken out.`
                      : `${attached === 1 ? "1 picture" : `${attached} pictures`} taken out${paper.figureCount > attached ? `, out of ${paper.figureCount} found` : ""}.`}
                  </p>
                </div>
              </div>
            ) : null}
            {paper && paper.notes.length > 0 ? (
              <ul className={styles.notes}>
                {paper.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            ) : null}

            {useModel && paper ? (
              <>
                <form action={geminiAction} className={styles.frm} onSubmit={() => setSource("gemini")}>
                  <input name="documentText" type="hidden" value={paper.text} />
                  <input name="documentName" type="hidden" value={paper.documentName} />
                  <FigureInputs figurePaths={figurePaths} />
                  <div className={styles.actions}>
                    <SubmitButton pendingLabel="Reading the paper…">Read it</SubmitButton>
                    {startAgain}
                    <PendingOverlay label={`${modelLabel} is reading the paper…`} detail="This usually takes under a minute. Keep this tab open." />
                  </div>
                  {usage ? (
                    <p className={`${styles.small} ${styles.muted}`}>
                      Last call: {usage.prompt.toLocaleString()} prompt tokens, {usage.answer.toLocaleString()} answer tokens
                      {usage.thinking > 0 ? `, ${usage.thinking.toLocaleString()} thinking tokens` : ", no thinking tokens"}.
                    </p>
                  ) : null}
                </form>
                <details>
                  <summary>Or run the prompt yourself</summary>
                  {byHand}
                </details>
              </>
            ) : (
              byHand
            )}

            <Problems problems={problems} />
          </div>
        </div>
      ) : null}

      {step === 3 && items ? (
        <div className={`${styles.card} ${styles.wide}`}>
          <div className={styles.frm}>
            <div>
              <h2 className={styles.title}>
                {items.length} {items.length === 1 ? "question" : "questions"} read
              </h2>
              {placement ? (
                <p className={`${styles.small} ${styles.muted}`}>
                  {placement.total} {placement.total === 1 ? "figure" : "figures"} in the paper, {placement.placed} placed
                </p>
              ) : null}
              <p className={`${styles.small} ${styles.muted}`}>
                {withProblems > 0 ? `${withProblems} need fixing on the review screen before they can be approved. ` : ""}Nothing is
                in the bank yet. Each question is compared with the bank when you send it.
              </p>
            </div>
            {placement && placement.unplaced.length > 0 ? (
              <div className="notice notice--warn" role="alert">
                <ul>
                  {placement.unplaced.map((n) => (
                    <li key={n}>
                      Figure {n} was not placed on any question. Add it on the review screen where it belongs.
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <ol className={styles.rows}>
              {items.map((item) => (
                <ItemSummary item={item} key={item.position} />
              ))}
            </ol>
            <form action={stageAction} className={styles.frm}>
              <input name="pasted" type="hidden" value={active.pasted} />
              <input name="documentName" type="hidden" value={active.documentName} />
              <input name="buildMock" type="hidden" value={buildMock ? "1" : ""} />
              {buildMock && linkRoundId ? <input name="roundId" type="hidden" value={linkRoundId} /> : null}
              <FigureInputs figurePaths={figurePaths} />
              <PaperSettings defaultMarks={active.defaultMarks} sections={sections} />
              <Problems problems={problems} />
              <div className={styles.actions}>
                <SubmitButton pendingLabel="Comparing with the bank…">{`Send ${items.length} for review`}</SubmitButton>
                {startAgain}
                <PendingOverlay label={`Staging ${items.length} questions for review…`} detail="Each is compared with the bank for duplicates. Keep this tab open." />
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <section>
        <div className="sh">
          <h2>Imports</h2>
        </div>
        {batches.length === 0 ? (
          <div className="card">
            <p className="muted">Nothing imported yet.</p>
          </div>
        ) : (
          <div className="card flush">
            {batches.map((batch) => (
              <Link className="row" href={`/admin/questions/import/${batch.batchId}`} key={batch.batchId}>
                <div className="grow">
                  <span className="t">{batch.sourceRef ?? "Untitled import"}</span>
                  <p className="s">
                    {batch.createdAt.slice(0, 10)} · {batch.pending} to review · {batch.approved} approved
                    {batch.rejected ? ` · ${batch.rejected} rejected` : ""}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
