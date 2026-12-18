"use client";

import Link from "next/link";
import { useActionState } from "react";

import { SubmitButton, Toast } from "@/shared/ui";

import { approveAllCleanAction, approveImportAction, discardPendingAction, linkImportAction, rejectImportAction } from "../actions/import-actions";
import type { ActionState } from "../action-state";
import type { Verdict } from "../duplicates";
import { importFailedNotice, importReviewErrors, importReviewToasts } from "../import-messages";
import { matchSection, reviewProblems, stagedToFormValues } from "../import-review";
import { buildQuestionHref } from "../list-params";
import { formatQuestionId } from "../question-id";
import { initialQuestionEditorState, type QuestionEditorState } from "../question-form";
import { questionTypeLabels } from "../question-input";
import type { ImportBatch, ImportRow } from "../queries/list-imports";
import type { QuestionSection } from "../queries/list-sections";
import { ActionToast, useActionOutcome } from "./action-toast";
import styles from "./import-flow.module.css";
import { QuestionEditor } from "./question-editor";

// Reviewing one import: each question beside what the document said, opened in
// the ordinary editor, approved into the bank one at a time (Annexure A).

export const importReviewPageSize = 10;

// Successes are toasts (v9); the refusal stays on the page.
const toasts = importReviewToasts;
const failedNotice = importFailedNotice;

function SourceColumn({ problems, row }: { problems: string[]; row: ImportRow }) {
  const source = row.parsed?.source || (typeof row.raw.source === "string" ? row.raw.source : "");
  return (
    <div className={styles.tile}>
      <p className="k">From the paper</p>
      {source ? (
        <p className={`question-text ${styles.tileBody}`}>{source}</p>
      ) : (
        <p className="muted">The model did not copy the original text. Compare against the document itself.</p>
      )}
      {row.parsed && row.parsed.notes.length > 0 ? (
        <ul className="muted">
          {row.parsed.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      ) : null}
      {row.status === "pending_review" && problems.length > 0 ? (
        <div className="form-error">
          <p>Fix before approving:</p>
          <ul>
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function excerpt(body: string): string {
  const flat = body.replace(/\s+/g, " ").trim();
  return flat.length > 160 ? `${flat.slice(0, 157)}…` : flat;
}

// v9's pill beside a flagged question: how alike the closest match is.
function matchPill(verdict: Verdict | undefined): string | null {
  if (verdict?.kind !== "possible") return null;
  const first = verdict.candidates[0];
  if (!first) return null;
  const percent = `${Math.round(first.similarity * 100)}%`;
  return first.source === "bank" ? `${percent} like ${formatQuestionId(first.questionId)}` : `${percent} like question ${first.position + 1}`;
}

const matchHeading: Record<Exclude<Verdict["kind"], "new">, string> = {
  possible: "may already be in the bank",
  repeat: "repeats an earlier question",
  same: "already in the bank",
};

// What still stops a pending row being approved, judged against the sections
// that exist now rather than as stored at staging: a section created since
// (D14) settles "choose a section". A row already held needs only linking.
function liveProblems(row: ImportRow, sections: QuestionSection[], orgId: number): string[] {
  if (!row.parsed) return row.problems;
  const kind = row.parsed.duplicate?.kind;
  if (kind === "same" || kind === "repeat") return [];
  return reviewProblems(row.parsed, matchSection(row.parsed.sectionName, sections), orgId);
}

// Whether a pending row needs a person. Mirrors approveAllCleanAction: a flagged
// match, a problem to fix, or an unreadable entry always does, as does a
// sub-question of a flagged set (`heldSets`), which waits for its set's decision.
function isClean(row: ImportRow, sections: QuestionSection[], orgId: number, heldSets: Set<number>): boolean {
  return (
    row.status === "pending_review" &&
    row.parsed !== null &&
    row.parsed.duplicate?.kind !== "possible" &&
    !heldSets.has(row.parsed.parentPosition ?? -1) &&
    liveProblems(row, sections, orgId).length === 0
  );
}

// One line on why a pending row cannot be approved in bulk, for the summary at
// the top. Null for a row that needs no decision.
function attentionReason(row: ImportRow, sections: QuestionSection[], orgId: number, heldSets: Set<number>): string | null {
  if (row.status !== "pending_review" || isClean(row, sections, orgId, heldSets)) return null;
  if (!row.parsed) return "Not a question the bank can hold. Reject it.";
  const verdict = row.parsed.duplicate;
  if (verdict?.kind === "possible") {
    const first = verdict.candidates[0];
    if (!first) return "Possibly the same as a question you already have.";
    const percent = `${Math.round(first.similarity * 100)}% similar`;
    if (row.parsed.type === "di_stimulus" && first.source === "bank") {
      return `Might be the same set as ${formatQuestionId(first.questionId)} in the bank (${percent}).`;
    }
    return first.source === "bank"
      ? `Might be the same as ${formatQuestionId(first.questionId)} in the bank (${percent}).`
      : `Might repeat question ${first.position + 1} of this paper (${percent}).`;
  }
  const problems = liveProblems(row, sections, orgId);
  if (problems.length === 0) return null;
  return problems.length === 1 ? problems[0] : `${problems[0]} (and ${problems.length - 1} more)`;
}

function LinkButton({
  action,
  batchId,
  importId,
  label,
  questionId,
}: {
  action: (formData: FormData) => void;
  batchId: string;
  importId: number;
  label: string;
  questionId: number;
}) {
  return (
    <form action={action}>
      <input name="importId" type="hidden" value={importId} />
      <input name="batchId" type="hidden" value={batchId} />
      <input name="questionId" type="hidden" value={questionId} />
      <SubmitButton compact pendingLabel="Linking…" variant="secondary">
        {label}
      </SubmitButton>
    </form>
  );
}

// What the bank already holds of this question (D22-D24).
function DuplicateNotice({
  bankTexts,
  batchId,
  linkAction,
  questionIdAt,
  row,
  verdict,
}: {
  bankTexts: Record<number, string>;
  batchId: string;
  linkAction: (formData: FormData) => void;
  questionIdAt: (position: number) => number | null;
  row: ImportRow;
  verdict: Verdict;
}) {
  if (verdict.kind === "new") return verdict.note ? <p className="notice">{verdict.note}</p> : null;

  if (verdict.kind === "same") {
    return (
      <div className="notice notice--success">
        <p>
          <strong>Already in the bank as {formatQuestionId(verdict.questionId)}.</strong> The text, options, answer
          and pictures are the same, so it is linked rather than copied.
        </p>
        <LinkButton action={linkAction} batchId={batchId} importId={row.id} label={`Link to ${formatQuestionId(verdict.questionId)}`} questionId={verdict.questionId} />
      </div>
    );
  }

  if (verdict.kind === "repeat") {
    const earlier = questionIdAt(verdict.position);
    return (
      <div className="notice notice--success">
        <p>
          <strong>Repeats question {verdict.position + 1} of this paper.</strong> It becomes whatever that one
          becomes.
        </p>
        {earlier === null ? (
          <p className="muted">Decide question {verdict.position + 1} first.</p>
        ) : (
          <LinkButton action={linkAction} batchId={batchId} importId={row.id} label={`Link to ${formatQuestionId(earlier)}`} questionId={earlier} />
        )}
      </div>
    );
  }

  const isSubQuestion = row.parsed?.parentPosition !== null && row.parsed?.parentPosition !== undefined;
  if (row.parsed?.type === "di_stimulus") {
    // A set is linked whole or not at all. "Corrected version" is not offered:
    // it would replace the passage only and leave its sub-questions to be added
    // to the existing set.
    return (
      <div className="notice notice--warn">
        <p>
          <strong>Possibly the same as a set you already have.</strong> Decide: link it as the same set, which links
          each of its sub-questions to that set&apos;s in order, or approve it as a different set.
        </p>
        <ul>
          {verdict.candidates.flatMap((candidate) =>
            candidate.source === "bank"
              ? [
                  <li key={`bank-${candidate.questionId}`}>
                    {formatQuestionId(candidate.questionId)} ·{" "}
                    {`${Math.round(candidate.similarity * 100)}% similar passage${candidate.sameText ? ", identical wording" : ""}`}
                    {bankTexts[candidate.questionId] ? <p className="question-text">{excerpt(bankTexts[candidate.questionId])}</p> : null}
                    <LinkButton
                      action={linkAction}
                      batchId={batchId}
                      importId={row.id}
                      label={`Same set — link to ${formatQuestionId(candidate.questionId)}`}
                      questionId={candidate.questionId}
                    />
                  </li>,
                ]
              : [],
          )}
        </ul>
      </div>
    );
  }
  return (
    <div className="notice notice--warn">
      <p>
        <strong>Possibly the same as a question you already have.</strong> Decide: link it as the same question,
        save it as a corrected version of that one, or approve it as a different question.
      </p>
      <ul>
        {verdict.candidates.map((candidate) => {
          const percent = `${Math.round(candidate.similarity * 100)}% similar text${candidate.sameText ? ", identical wording" : ""}`;
          if (candidate.source === "paper") {
            const earlier = questionIdAt(candidate.position);
            return (
              <li key={`paper-${candidate.position}`}>
                Question {candidate.position + 1} of this paper · {percent}
                {earlier !== null && !isSubQuestion ? (
                  <LinkButton action={linkAction} batchId={batchId} importId={row.id} label={`Same question — link to ${formatQuestionId(earlier)}`} questionId={earlier} />
                ) : null}
              </li>
            );
          }
          return (
            <li key={`bank-${candidate.questionId}`}>
              {formatQuestionId(candidate.questionId)} · {percent}
              {bankTexts[candidate.questionId] ? <p className="question-text">{excerpt(bankTexts[candidate.questionId])}</p> : null}
              {isSubQuestion ? null : (
                <LinkButton
                  action={linkAction}
                  batchId={batchId}
                  importId={row.id}
                  label={`Same question — link to ${formatQuestionId(candidate.questionId)}`}
                  questionId={candidate.questionId}
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ReviewActions({ batchId, cleanCount, remaining }: { batchId: string; cleanCount: number; remaining: number }) {
  const [approveState, approveAction] = useActionState(approveAllCleanAction, null);
  const [discardState, discardAction] = useActionState(discardPendingAction, null);
  const outcome = useActionOutcome<ActionState>([approveState, discardState]);
  const notice = outcome.state?.notice;
  const toastMessage = notice && Object.hasOwn(toasts, notice) ? toasts[notice] : null;
  const errorCode = outcome.state?.error;
  const errorText = errorCode && Object.hasOwn(importReviewErrors, errorCode) ? importReviewErrors[errorCode] : null;

  return (
    <>
      <ActionToast key={outcome.key} message={toastMessage} />
      {errorText ? <p className="notice notice--error" role="alert">{errorText}</p> : null}
      {cleanCount > 0 || remaining > 0 ? (
        <div className={styles.actions}>
          {cleanCount > 0 ? (
            <form action={approveAction}>
              <input name="batchId" type="hidden" value={batchId} />
              <SubmitButton pendingLabel="Approving…">{`Approve all clean (${cleanCount})`}</SubmitButton>
            </form>
          ) : null}
          {remaining > 0 ? (
            <form action={discardAction}>
              <input name="batchId" type="hidden" value={batchId} />
              <SubmitButton pendingLabel="Discarding…" variant="danger">
                Discard what is not approved
              </SubmitButton>
            </form>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

function ReviewRow({
  bankTexts,
  batchId,
  imageUrls,
  orgId,
  parentSets,
  questionIdAt,
  row,
  sections,
  topics,
}: {
  bankTexts: Record<number, string>;
  batchId: string;
  imageUrls: Record<string, string>;
  orgId: number;
  parentSets: Record<number, { body: string; id: number; sectionId: number }>;
  questionIdAt: (position: number) => number | null;
  row: ImportRow;
  sections: QuestionSection[];
  topics: string[];
}) {
  const [approveState, approveAction] = useActionState(approveImportAction, initialQuestionEditorState);
  const [linkState, linkAction] = useActionState(linkImportAction, null);
  const [rejectState, rejectAction] = useActionState(rejectImportAction, null);
  const outcome = useActionOutcome<QuestionEditorState | ActionState>([approveState, linkState, rejectState]);
  const notice = outcome.state?.notice;
  const toastMessage = notice && Object.hasOwn(toasts, notice) ? toasts[notice] : null;
  const errorCode = outcome.state?.error;
  const errorText = errorCode && Object.hasOwn(importReviewErrors, errorCode) ? importReviewErrors[errorCode] : null;

  const parsed = row.parsed;
  const verdict = row.status === "pending_review" ? parsed?.duplicate : undefined;
  const heading = `Question ${row.position + 1} · ${parsed ? questionTypeLabels[parsed.type] : "Unreadable entry"}${
    parsed?.parentPosition !== null && parsed?.parentPosition !== undefined ? ` · part of set ${parsed.parentPosition + 1}` : ""
  }${verdict && verdict.kind !== "new" ? ` · ${matchHeading[verdict.kind]}` : ""}`;
  const pill = matchPill(verdict);
  const parentSet = parsed?.parentPosition != null ? parentSets[parsed.parentPosition] ?? null : null;
  const waitingForSet = parsed?.parentPosition != null && !parentSet;
  // Already held: linking is the only sensible approval, so no editor.
  const linkOnly = verdict?.kind === "same" || verdict?.kind === "repeat";
  const correctable =
    verdict?.kind === "possible" && parsed?.parentPosition === null && parsed.type !== "di_stimulus"
      ? verdict.candidates.flatMap((candidate) => (candidate.source === "bank" ? [candidate.questionId] : []))
      : [];

  return (
    <section className={styles.qcard} id={`import-${row.id}`}>
      <ActionToast key={outcome.key} message={toastMessage} />
      {errorText ? <p className="notice notice--error" role="alert">{errorText}</p> : null}
      <div className={styles.qhead}>
        <h3>{heading}</h3>
        {row.status === "approved" && row.questionId ? (
          <Link className="pill pill--active" href={buildQuestionHref("/admin/questions", row.questionId)}>
            Approved — open in the bank
          </Link>
        ) : row.status === "rejected" ? (
          <span className="pill pill--disabled">Rejected</span>
        ) : pill ? (
          <span className="pill sky">{pill}</span>
        ) : null}
      </div>

      {verdict ? (
        <DuplicateNotice bankTexts={bankTexts} batchId={batchId} linkAction={linkAction} questionIdAt={questionIdAt} row={row} verdict={verdict} />
      ) : null}

      <div className={styles.pair}>
        <SourceColumn problems={liveProblems(row, sections, orgId)} row={row} />

        {row.status !== "pending_review" || linkOnly ? null : !parsed ? (
          <p className="muted">This entry is not a question this bank can hold. Reject it.</p>
        ) : waitingForSet ? (
          <p className="notice notice--warn">Approve the set&apos;s passage (question {parsed.parentPosition! + 1}) first.</p>
        ) : (
          <div className={styles.saved}>
            <p className="k">As it will be saved</p>
            <QuestionEditor
              alternateSubmits={correctable.map((questionId) => ({
                label: `Save as a corrected version of ${formatQuestionId(questionId)}`,
                name: "intoQuestionId",
                value: String(questionId),
              }))}
              formAction={approveAction}
              hidden={{ importId: String(row.id) }}
              imageUrls={imageUrls}
              initialValues={stagedToFormValues(parsed, matchSection(parsed.sectionName, sections))}
              orgId={orgId}
              parent={parentSet}
              questionId={null}
              sections={sections}
              state={approveState}
              submitLabel={
                verdict?.kind !== "possible"
                  ? "Approve into the bank"
                  : parsed.type === "di_stimulus"
                    ? "Approve as a different set"
                    : "Approve as a different question"
              }
              topics={topics}
              type={parsed.type}
            />
          </div>
        )}
      </div>

      {row.status === "pending_review" ? (
        <form action={rejectAction} className={styles.actions}>
          <input name="importId" type="hidden" value={row.id} />
          <input name="batchId" type="hidden" value={batchId} />
          <SubmitButton pendingLabel="Rejecting…" variant="ghost">
            Reject
          </SubmitButton>
        </form>
      ) : null}
    </section>
  );
}

export function ImportReviewScreen({
  bankTexts,
  batch,
  batchId,
  expanded,
  imageUrls,
  notice,
  orgId,
  page,
  parentSets,
  sections,
  topics,
}: {
  // Texts of the bank questions pending rows may match, by question id.
  bankTexts: Record<number, string>;
  batch: ImportBatch;
  batchId: string;
  // Whether the one-by-one list starts open: it does once the admin is working
  // through it (a page chosen, or back from approving or rejecting one).
  expanded: boolean;
  // Signed URLs for the figures taken out of a Word upload, by object path.
  imageUrls: Record<string, string>;
  notice: string | null;
  orgId: number;
  page: number;
  // Approved DI set passages in this batch, by their staged position.
  parentSets: Record<number, { body: string; id: number; sectionId: number }>;
  sections: QuestionSection[];
  topics: string[];
}) {
  const counts = { approved: 0, pending_review: 0, rejected: 0 };
  for (const row of batch.rows) counts[row.status] += 1;

  // Sets waiting on a "same set or different set" decision, by staged position.
  const heldSets = new Set(
    batch.rows.flatMap((row) =>
      row.status === "pending_review" && row.parsed?.type === "di_stimulus" && row.parsed.duplicate?.kind === "possible" ? [row.position] : [],
    ),
  );
  const cleanCount = batch.rows.filter((row) => isClean(row, sections, orgId, heldSets)).length;
  const questionIdAt = (position: number) =>
    batch.rows.find((row) => row.position === position && row.status === "approved")?.questionId ?? null;

  // The summary's "needs your attention" list, each linking to its question on
  // the right page of the one-by-one list.
  const attention = batch.rows.flatMap((row, index) => {
    const reason = attentionReason(row, sections, orgId, heldSets);
    if (reason === null) return [];
    const onPage = Math.floor(index / importReviewPageSize) + 1;
    return [{ href: `/admin/questions/import/${batchId}?page=${onPage}#import-${row.id}`, id: row.id, number: row.position + 1, reason }];
  });

  const pageCount = Math.max(1, Math.ceil(batch.rows.length / importReviewPageSize));
  const current = Math.min(page, pageCount);
  const rows = batch.rows.slice((current - 1) * importReviewPageSize, current * importReviewPageSize);

  return (
    <>
      <Toast messages={toasts} />
      {notice === "failed" ? (
        <p className="notice notice--error" role="alert">
          {failedNotice}
        </p>
      ) : null}

      <div className="sh">
        <h2>{batch.sourceRef ?? "Untitled import"}</h2>
        <p>
          Imported {batch.createdAt.slice(0, 10)}
          {counts.rejected > 0 ? ` · ${counts.rejected} rejected` : ""}
        </p>
      </div>

      <div className="g4">
        {(
          [
            [batch.rows.length, "read"],
            [cleanCount, "ready"],
            [attention.length, "need you"],
            [counts.approved, "approved"],
          ] as const
        ).map(([value, label]) => (
          <div className={styles.stat} key={label}>
            <p className={styles.figure}>{value}</p>
            <p className={styles.label}>{label}</p>
          </div>
        ))}
      </div>

      {attention.length > 0 ? (
        <div className="notice notice--warn">
          <p>
            <strong>Needs your attention</strong>
          </p>
          <ul>
            {attention.map((item) => (
              <li key={item.id}>
                <Link href={item.href}>Question {item.number}</Link>: {item.reason}
              </li>
            ))}
          </ul>
        </div>
      ) : counts.pending_review > 0 ? (
        <p className="callout moss">Nothing needs a decision: approve the ready questions in one go.</p>
      ) : null}

      <p className="muted">
        Check each question against the paper, correct anything the model got
        wrong, add any figure it flagged, then approve. A figure taken out of a
        Word upload is already attached; one the document could not give up is
        named in the notes and has to be pasted in. Nothing enters the bank
        until you approve it, and a DI set&apos;s passage is approved before its
        questions.
      </p>

      <ReviewActions batchId={batchId} cleanCount={cleanCount} remaining={counts.pending_review + counts.rejected} />

      <details className="builder__disclosure" open={expanded}>
        <summary>
          Review all {batch.rows.length} {batch.rows.length === 1 ? "question" : "questions"} one by one
        </summary>
        <div className={styles.list}>
          {rows.map((row) => (
            <ReviewRow
              bankTexts={bankTexts}
              batchId={batchId}
              imageUrls={imageUrls}
              key={row.id}
              orgId={orgId}
              parentSets={parentSets}
              questionIdAt={questionIdAt}
              row={row}
              sections={sections}
              topics={topics}
            />
          ))}
        </div>

        {pageCount > 1 ? (
          <nav aria-label="Pagination" className="pagination">
            {current > 1 ? (
              <Link href={`/admin/questions/import/${batchId}?page=${current - 1}`} rel="prev">
                Previous
              </Link>
            ) : (
              <span className="muted">Previous</span>
            )}
            <span className="muted">
              Page {current} of {pageCount}
            </span>
            {current < pageCount ? (
              <Link href={`/admin/questions/import/${batchId}?page=${current + 1}`} rel="next">
                Next
              </Link>
            ) : (
              <span className="muted">Next</span>
            )}
          </nav>
        ) : null}
      </details>
    </>
  );
}
