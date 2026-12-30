"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode } from "react";

import { ItemTypeIcon } from "@/features/curriculum/components/item-type-icon";
import { ImportFlow, type ImportFlowAdapter, type ImportResult } from "@/features/import-flow/import-flow";
import { Button, PanelClose, PanelLink, WorkPopup } from "@/shared/ui";

import { approveMockPaperAction, approvePaperAction, approveTopicPaperAction, discardPaperAction, stagePaperAction } from "../actions/import-actions";
import { figurePlacement } from "../import-review";
import { parseImportedQuestions } from "../import-spec";
import { findMissing } from "../missing-details";
import { dropOriginal, keepOriginal } from "../original-store";
import { clearDraft } from "../paper-draft";
import {
  applyMissingAnswers,
  defaultPaperSettings,
  looseFigures,
  paperFlags,
  paperSections,
  pendingItems,
  reviewableFixItems,
  type PaperBatch,
  type PaperData,
} from "../paper-import";
import type { PaperApprovalInput } from "../queries/paper-approve";
import type { ImportBatchSummary } from "../queries/list-imports";
import { defaultTopicTestSettings, topicTestSettingsReady } from "../topic-test";
import { MissingDetailsStep } from "./missing-details-step";
import { OriginalView } from "./original-view";
import { PaperFix } from "./paper-fix";
import { PaperMockSettings, settingsReady } from "./paper-mock-settings";
import { PaperFinish } from "./paper-finish";
import { PaperReview, paperReviewPanel } from "./paper-review";
import { browserStorage, PaperSavedNote, PaperSavedNoteContext, usePaperProgress } from "./paper-saved";
import { PreviewLink } from "./mock-editor-actions";
import { type ExtractedPaper, WordUploadField } from "./word-upload-field";
import styles from "./paper-import.module.css";

// A paper imported in one popup (M2): load the file, copy the prompt and each
// part of the paper into a chat assistant, paste each reply back, fill in what
// the read could not find, fix what is flagged, look over everything, and
// approve. The same flow serves three imports, told apart by `mode`:
//   bank  the questions go straight to the bank;
//   mock  they also become a draft mock, with its settings as one more step;
//   topic they also become a published topic test appended to a module.
//
// The model's whole answer is pasted in one box and validates itself as it is
// pasted; Continue stages it on the server before anything else happens. The popup's address then carries its batch, so a refresh or a
// closed popup picks it up at the first step after reading.

type Receipt = { approved: number; left: number; linked: number; mockId: number | null };

const emptyPaper: ExtractedPaper = { documentName: "", figureAnchors: [], figureCount: 0, figurePaths: {}, notes: [], text: "" };

function check(pasted: string): ImportResult<string> {
  const outcome = parseImportedQuestions(pasted);
  if (outcome.problems.length > 0 || outcome.items.length === 0) return { ok: false, error: outcome.problems.join(" ") || "There is nothing to import." };
  return { ok: true, value: pasted };
}

function stageForm(paper: ExtractedPaper, pasted: string, roundId: number | null): FormData {
  const form = new FormData();
  form.set("pasted", pasted);
  form.set("documentName", paper.documentName);
  form.set("documentText", paper.text);
  form.set("figureAnchors", JSON.stringify(paper.figureAnchors));
  for (const [n, path] of Object.entries(paper.figurePaths)) form.append("figures", `${n}:${path}`);
  if (roundId !== null) form.set("roundId", String(roundId));
  return form;
}

function toData(batch: PaperBatch, topic: boolean, paper?: ExtractedPaper): PaperData {
  return {
    ...batch,
    figures: paper && Object.keys(paper.figurePaths).length > 0
      ? { ...figurePlacement(batch.items, paper.figurePaths), dismissed: [], paths: paper.figurePaths }
      : undefined,
    sourceText: paper?.text || batch.sourceText || undefined,
    settings: topic
      ? defaultTopicTestSettings(batch.documentName || "Topic test")
      : defaultPaperSettings(batch.documentName || "New mock", paperSections(batch.items)),
  };
}

function approval(data: PaperData): PaperApprovalInput {
  return {
    batchId: data.batchId,
    items: data.items
      .filter((item) => item.status === "pending_review")
      .map(({ decision, parsed, position, skipped }) => ({ decision, parsed, position, skipped })),
    newSections: data.newSections,
  };
}

function Paper({ panel, recent, source, userId }: { panel: string; recent: ImportBatchSummary[]; source: ExtractedPaper | undefined; userId: string }): ReactNode {
  const router = useRouter();
  const attached = Object.keys(source?.figurePaths ?? {}).length;
  return (
    <>
      {source && source.text ? (
        <div className="row">
          <ItemTypeIcon type="document" />
          <div className="grow">
            <span className="t">{source.documentName || "The paper"}</span>
            <p className="s">
              {attached === 0
                ? source.figureCount === 0 ? "No pictures in it." : `${source.figureCount} figures found, none of which could be taken out.`
                : `${attached === 1 ? "1 picture" : `${attached} pictures`} taken out${source.figureCount > attached ? `, out of ${source.figureCount} found` : ""}.`}
            </p>
          </div>
        </div>
      ) : null}
      {source && source.notes.length > 0 ? <ul className="muted">{source.notes.map((note) => <li key={note}>{note}</li>)}</ul> : null}
      {recent.length > 0 ? (
        <div>
          <p className="k">Pick up an import you left</p>
          <ul className={styles.recent}>
            {recent.map((batch) => (
              <li key={batch.batchId}>
                <PanelLink extra={{ batch: batch.batchId }} kind="work" name={panel} title={panel === "import-paper-v2" ? "Import paper V2" : "Import a paper"}>
                  {batch.sourceRef ?? "Untitled import"}
                </PanelLink>
                <span className="muted"> · {batch.createdAt.slice(0, 10)} · {batch.pending} to review </span>
                <Button
                  onClick={async () => {
                    // Refused, it is still there to pick up: keep the work on it.
                    if ((await discardPaperAction(batch.batchId)).ok) {
                      await dropOriginal(batch.batchId);
                      clearDraft(browserStorage(), userId, batch.batchId);
                    }
                    router.refresh();
                  }}
                  variant="ghost"
                >
                  Discard
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </>
  );
}

export interface PaperImportProps {
  batch: PaperBatch | null;
  v2?: boolean;
  current: string | string[] | undefined;
  mode: "bank" | "mock" | "topic";
  // The module a topic test is appended to (mode "topic" only).
  moduleId?: number;
  orgId: number;
  prompt: string;
  // Imports with questions still to decide, offered at Choose.
  recent: ImportBatchSummary[];
  // The ARS round a mock import links itself to.
  roundId: number | null;
  roundName: string | null;
  // Whose saved work this browser may open.
  userId: string;
}

export function PaperImport({ batch, current, mode, moduleId, orgId, prompt, recent, roundId, roundName, userId, v2 = false }: PaperImportProps) {
  const topic = mode === "topic";
  const mock = mode === "mock";
  const name = v2 ? "import-paper-v2" : mock ? "import-paper" : topic ? "import-topic" : "import";
  const title = v2 ? "Import paper V2" : topic ? "Import a paper as a topic test" : mock ? "Import a paper as a mock" : "Import a paper";
  const progress = usePaperProgress({ mode, server: batch ? toData(batch, topic) : undefined, userId });
  const { finish, onQuestion, opened } = progress;

  if (batch && !mock && !topic && pendingItems(batch.items).length === 0) {
    return (
      <WorkPopup current={current} drop={["batch"]} name={name} title={title}>
        <p>Every question in this import has been decided. Nothing is left to do.</p>
        <PanelClose>Done</PanelClose>
      </WorkPopup>
    );
  }

  if (!opened) {
    return (
      <WorkPopup current={current} drop={["batch", "round"]} name={name} title={title}>
        <p role="status">Opening your work…</p>
      </WorkPopup>
    );
  }

  const bankNames = (data: PaperData) => [...data.sections.map((section) => section.name), ...data.newSections];
  const stagedQuestions = (data: PaperData) => pendingItems(data.items).flatMap((item) => (item.parsed ? [item.parsed] : []));

  const adapter: ImportFlowAdapter<ExtractedPaper, null, string, PaperData, number, Receipt> = {
    choose: ({ source, onChange, onContinue }) => (
      <div className="stack-form">
        {roundName ? <p className="notice">The mock built from this paper links itself to the ARS round <strong>{roundName}</strong>.</p> : null}
        <WordUploadField onExtracted={(paper) => onChange(paper ?? undefined)} orgId={orgId} />
        <p className={styles.noFile}>
          No file?{" "}
          <button
            className={styles.link}
            onClick={() => {
              onChange(emptyPaper);
              onContinue(emptyPaper);
            }}
            type="button"
          >
            Paste an answer
          </button>
        </p>
        <Paper panel={name} recent={recent} source={source} userId={userId} />
      </div>
    ),
    reader: {
      manual: true,
      intro: (paper) => paper.text.trim()
        ? "Copy the prompt and paper, paste it into any chat assistant with the PDF attached so it sees the pictures, then paste its whole reply in the box."
        : v2 ? "Paste the whole answer. Without the original file, check picture placement and source order against your copy." : "Paste the whole answer you already have.",
      prepare: (paper) => ({
        ok: true,
        value: [{
          id: "whole",
          label: paper.text.trim() ? "The whole paper" : "Your answer",
          copy: paper.text.trim() ? `${prompt}\n\n${paper.text}` : undefined,
          input: null,
        }],
      }),
      read: () => ({ ok: false, error: "Paste the answer." }),
      paste: (_paper, _part, text) => check(text),
      finish: async (paper, [merged], report) => {
        report("Comparing with the bank…");
        const staged = await stagePaperAction(stageForm(paper, merged, roundId));
        if (!staged.ok) return { ok: false, error: staged.error };
        // Before the review opens, so the original is there to show.
        if (paper.original) await keepOriginal(staged.batch.batchId, paper.original);
        // The popup's own address now names the import, so a refresh resumes it.
        const url = new URL(window.location.href);
        url.searchParams.set("batch", staged.batch.batchId);
        window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
        return { ok: true, value: toData(staged.batch, topic, paper) };
      },
    },
    details: {
      needed: (data) => {
        const missing = findMissing(stagedQuestions(data), bankNames(data));
        return missing.marks || missing.sectionless > 0 || missing.unknownSections.length > 0;
      },
      render: ({ data, onDone }) => (
        <MissingDetailsStep
          bankSections={bankNames(data)}
          items={stagedQuestions(data)}
          onDone={(answers) => onDone(applyMissingAnswers(data, answers))}
        />
      ),
    },
    correction: {
      flags: (data) => {
        const questions = paperFlags(data, orgId).map(({ flag, item }) => ({
          id: String(item.position),
          reason: `${item.label}: ${flag.reason}`,
          value: item.position,
        }));
        const pictures = looseFigures(data).map(({ n }) => ({
          id: `figure-${n}`,
          reason: `Figure ${n} was not placed on a question`,
          value: -n,
        }));
        const all = [...questions, ...pictures];
        if (all.length === 0) return [];
        if (data.focus !== undefined) {
          const at = all.findIndex((entry) => entry.value === data.focus);
          if (at > 0) {
            all.unshift(...all.splice(at, 1));
          } else if (at < 0 && data.focus >= 0) {
            const reviewed = reviewableFixItems(data, orgId).find((entry) => entry.position === data.focus);
            if (reviewed) {
              all.unshift({ id: `reviewed-${reviewed.position}`, reason: `${reviewed.label}: Reviewed`, value: reviewed.position });
            }
          }
        }
        return all;
      },
      render: ({ data, flag, onChange }) => {
        const item = data.items.find((entry) => entry.position === flag.value);
        const original = item ? <OriginalView data={data} item={item} /> : undefined;
        return <PaperFix data={data} onChange={onChange} orgId={orgId} original={original} position={flag.value} />;
      },
    },
    review: {
      panel: (data) => paperReviewPanel(data, orgId),
      render: ({ data, onChange }) => <PaperReview data={data} onChange={onChange} onQuestion={onQuestion} orgId={orgId} start={progress.question.current} />,
    },
    approval: topic
      ? {
          mode: "direct",
          approve: async (data): Promise<ImportResult<Receipt>> => {
            if (moduleId === undefined) return { ok: false, error: "Open this import from the module that should hold the topic test." };
            const result = await approveTopicPaperAction(approval(data), data.settings, moduleId);
            if (result.ok) {
              finish(data.batchId);
              await dropOriginal(data.batchId);
            }
            return result.ok ? { ok: true, value: { approved: result.approved, left: result.left, linked: result.linked, mockId: result.mockId } } : { ok: false, error: result.error };
          },
          summary: (receipt) => (
            <p>
              Topic test published and added to the module. {receipt.approved + receipt.linked} questions are in the bank
              {receipt.left > 0 ? `; ${receipt.left} left out` : ""}.
            </p>
          ),
        }
      : mock
        ? {
            mode: "draft",
            approve: async (data): Promise<ImportResult<Receipt>> => {
              const result = await approveMockPaperAction(approval(data), data.settings, v2);
              if (result.ok) {
                finish(data.batchId);
                await dropOriginal(data.batchId);
              }
              if (v2 && result.ok) window.location.assign(`/admin/mocks/${result.mockId}`);
              return result.ok ? { ok: true, value: { approved: result.approved, left: result.left, linked: result.linked, mockId: result.mockId } } : { ok: false, error: result.error };
            },
            summary: (receipt) => (
              <p>
                Mock saved as a draft no student can see. {receipt.approved + receipt.linked} questions are in the bank
                {receipt.left > 0 ? `; ${receipt.left} left out` : ""}.
              </p>
            ),
          }
        : {
            mode: "direct",
            approve: async (data): Promise<ImportResult<Receipt>> => {
              const result = await approvePaperAction(approval(data));
              if (result.ok) finish(data.batchId);
              if (result.ok && data.items.every((item) => !item.skipped)) await dropOriginal(data.batchId);
              return result.ok ? { ok: true, value: { approved: result.approved, left: result.left, linked: result.linked, mockId: null } } : { ok: false, error: result.error };
            },
            summary: (receipt) => (
              <p>
                {receipt.approved + receipt.linked} {receipt.approved + receipt.linked === 1 ? "question" : "questions"} added to the bank
                {receipt.linked > 0 ? ` (${receipt.linked} already there, linked)` : ""}
                {receipt.left > 0 ? `; ${receipt.left} left out` : ""}.
              </p>
            ),
          },
    ...(mock || topic
      ? {
          settings: {
            canContinue: topic
              ? (data: PaperData) => topicTestSettingsReady(data.settings)
              : (data: PaperData) => settingsReady(data) && (!v2 || paperSections(data.items).some((section) => section.questions > 0)),
            render: ({ data, onChange }: { data: PaperData; onChange: (data: PaperData) => void }) => (
              <>
                {v2 ? <PaperFinish data={data} onChange={onChange} /> : null}
                <PaperMockSettings data={data} onChange={onChange} topicTest={topic} />
              </>
            ),
          },
          preview: (receipt: Receipt) =>
            receipt.mockId === null ? null : (
              <div className="form-actions">
                <PreviewLink id={receipt.mockId} />
                <Link className="button button--secondary" href={`/admin/mocks/${receipt.mockId}`}>
                  {topic ? "Open the topic test" : "Open the mock to publish it"}
                </Link>
              </div>
            ),
        }
      : {}),
  };

  const note = <PaperSavedNote gone={opened.gone} onStartAgain={progress.startAgain} status={progress.status} unsigned={opened.unsigned} />;
  return (
    <PaperSavedNoteContext.Provider value={note}>
      <ImportFlow
        adapter={adapter}
        compactPaperSteps={v2}
        current={current}
        drop={["batch", "round"]}
        initial={opened.data}
        initialStep={opened.step}
        key={opened.generation}
        name={name}
        onProgress={progress.onProgress}
        status={note}
        title={title}
      />
    </PaperSavedNoteContext.Provider>
  );
}
