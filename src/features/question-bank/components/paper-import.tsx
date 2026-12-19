"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useRef } from "react";

import { ItemTypeIcon } from "@/features/curriculum/components/item-type-icon";
import { ImportFlow, type ImportFlowAdapter, type ImportResult } from "@/features/import-flow/import-flow";
import { Button, CopyButton, PanelClose, PanelLink, WorkPopup } from "@/shared/ui";

import { approveMockPaperAction, approvePaperAction, discardPaperAction, readPaperWithModelAction, stagePaperAction } from "../actions/import-actions";
import { figurePlacement } from "../import-review";
import { parseImportedQuestions } from "../import-spec";
import { findMissing } from "../missing-details";
import {
  applyMissingAnswers,
  defaultPaperSettings,
  paperFlags,
  paperSections,
  pendingItems,
  type PaperBatch,
  type PaperData,
} from "../paper-import";
import type { PaperApprovalInput } from "../queries/paper-approve";
import type { ImportBatchSummary } from "../queries/list-imports";
import { MissingDetailsStep } from "./missing-details-step";
import { PaperFix } from "./paper-fix";
import { PaperMockSettings, settingsReady } from "./paper-mock-settings";
import { PaperReview, paperReviewPanel } from "./paper-review";
import { PreviewLink } from "./mock-editor-actions";
import { type ExtractedPaper, WordUploadField } from "./word-upload-field";
import styles from "./paper-import.module.css";

// A paper imported in one popup (M2): choose the file, read it, fill in what the
// read could not find, fix what is flagged, look over everything, and approve.
// The same flow serves two imports, told apart by `mode`:
//   bank  the questions go straight to the bank;
//   mock  they also become a draft mock, with its settings as one more step.
//
// Reading is copy-and-paste until the platform's own model is switched on. The
// seam is `reader.read`: it calls the model when there is one, and says so when
// there is not, which hands the admin the paste box for that part. Reading in
// parts, a check pass and page pictures (M6) change that one function.
//
// The read is staged on the server before anything else happens, and the popup's
// address then carries its batch, so a refresh or a closed popup picks it up at
// the first step after reading.

type Receipt = { approved: number; left: number; linked: number; mockId: number | null };

const emptyPaper: ExtractedPaper = { documentName: "", figureCount: 0, figurePaths: {}, notes: [], text: "" };

function check(pasted: string): ImportResult<string> {
  const outcome = parseImportedQuestions(pasted);
  if (outcome.problems.length > 0 || outcome.items.length === 0) return { ok: false, error: outcome.problems.join(" ") || "There is nothing to import." };
  return { ok: true, value: pasted };
}

function stageForm(paper: ExtractedPaper, pasted: string, roundId: number | null): FormData {
  const form = new FormData();
  form.set("pasted", pasted);
  form.set("documentName", paper.documentName);
  for (const [n, path] of Object.entries(paper.figurePaths)) form.append("figures", `${n}:${path}`);
  if (roundId !== null) form.set("roundId", String(roundId));
  return form;
}

function toData(batch: PaperBatch, paper?: ExtractedPaper): PaperData {
  return {
    ...batch,
    figures: paper && Object.keys(paper.figurePaths).length > 0 ? figurePlacement(batch.items, paper.figurePaths) : undefined,
    settings: defaultPaperSettings(batch.documentName || "New mock", paperSections(batch.items)),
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

function Paper({ panel, recent, source }: { panel: string; recent: ImportBatchSummary[]; source: ExtractedPaper | undefined }): ReactNode {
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
                <PanelLink extra={{ batch: batch.batchId }} kind="work" name={panel} title="Import a paper">
                  {batch.sourceRef ?? "Untitled import"}
                </PanelLink>
                <span className="muted"> · {batch.createdAt.slice(0, 10)} · {batch.pending} to review </span>
                <Button
                  onClick={async () => {
                    await discardPaperAction(batch.batchId);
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
  current: string | string[] | undefined;
  mode: "bank" | "mock";
  modelAvailable: boolean;
  orgId: number;
  prompt: string;
  // Imports with questions still to decide, offered at Choose.
  recent: ImportBatchSummary[];
  // The ARS round a mock import links itself to.
  roundId: number | null;
  roundName: string | null;
}

export function PaperImport({ batch, current, mode, modelAvailable, orgId, prompt, recent, roundId, roundName }: PaperImportProps) {
  // Copy-only: the model's answer is pasted on Choose, and Read uses it straight away.
  const answer = useRef("");
  const mock = mode === "mock";
  const name = mock ? "import-paper" : "import";
  const title = mock ? "Import a paper as a mock" : "Import a paper";

  if (batch && !mock && pendingItems(batch.items).length === 0) {
    return (
      <WorkPopup current={current} drop={["batch"]} name={name} title={title}>
        <p>Every question in this import has been decided. Nothing is left to do.</p>
        <PanelClose>Done</PanelClose>
      </WorkPopup>
    );
  }

  const bankNames = (data: PaperData) => [...data.sections.map((section) => section.name), ...data.newSections];
  const stagedQuestions = (data: PaperData) => pendingItems(data.items).flatMap((item) => (item.parsed ? [item.parsed] : []));

  const adapter: ImportFlowAdapter<ExtractedPaper, null, string, PaperData, number, Receipt> = {
    choose: ({ source, onChange }) => (
      <div className="stack-form">
        {roundName ? <p className="notice">The mock built from this paper links itself to the ARS round <strong>{roundName}</strong>.</p> : null}
        {modelAvailable ? null : (
          <div className="notice">
            <p><strong>Gemini route deactivated.</strong> Copy and paste instead:</p>
            <ol>
              <li>Choose the paper below.</li>
              <li>Copy the prompt and paper into any model (Claude, ChatGPT), with the PDF attached so it sees the pictures.</li>
              <li>Paste the model&apos;s whole answer in the box below and press Read.</li>
            </ol>
            {source?.text ? <CopyButton label="Copy prompt and paper" text={`${prompt}\n\n${source.text}`} variant="primary" /> : <CopyButton label="Copy the prompt" text={prompt} variant="secondary" />}
          </div>
        )}        <WordUploadField onExtracted={(paper) => onChange(paper ?? undefined)} orgId={orgId} />
        <p className="muted">
          No file?{" "}
          <button className="button button--ghost button--compact" onClick={() => onChange(emptyPaper)} type="button">
            Paste a model&apos;s answer instead
          </button>
        </p>
        {modelAvailable ? null : (
          <label className="stack-form">
            <span className="k">The model&apos;s answer</span>
            <textarea
              defaultValue={answer.current}
              onChange={(event) => {
                answer.current = event.target.value;
                if (!source && event.target.value.trim()) onChange(emptyPaper);
              }}
              placeholder="Paste the model's whole answer here"
              rows={8}
            />
          </label>
        )}
        <Paper panel={name} recent={recent} source={source} />
      </div>
    ),
    reader: {
      prepare: (paper) => ({ ok: true, value: [{ id: "paper", label: paper.documentName || "The pasted answer", input: null }] }),
      read: async (paper, _part, report) => {
        if (answer.current.trim()) return check(answer.current);
        if (!paper.text) return { ok: false, error: "There is no paper to read. Paste the model's answer." };
        if (!modelAvailable || Object.keys(paper.figurePaths).length === 0) {
          return { ok: false, error: "Copy the prompt and paper into any model, then paste its whole answer." };
        }
        report("Reading the paper…");
        const form = new FormData();
        form.set("documentText", paper.text);
        form.set("documentName", paper.documentName);
        for (const [n, path] of Object.entries(paper.figurePaths)) form.append("figures", `${n}:${path}`);
        const result = await readPaperWithModelAction(form);
        return result.ok ? check(result.pasted) : { ok: false, error: result.error };
      },
      paste: (_paper, _part, text) => check(text),
      pasteHelp: (paper) => (
        <div className="stack-form">
          <p className="muted">
            {paper.text
              ? `Copy, paste into any model, then paste its whole answer below.${Object.keys(paper.figurePaths).length > 0 ? " Keep the [[figure:N]] markers as they are." : ""}`
              : "Copy the prompt into any model with the paper attached, then paste its whole answer below."}
          </p>
          <CopyButton label={paper.text ? "Copy prompt and paper" : "Copy the prompt"} text={paper.text ? `${prompt}\n\n${paper.text}` : prompt} variant="primary" />
        </div>
      ),
      finish: async (paper, [pasted], report) => {
        report("Comparing with the bank…");
        const staged = await stagePaperAction(stageForm(paper, pasted, roundId));
        if (!staged.ok) return { ok: false, error: staged.error };
        // The popup's own address now names the import, so a refresh resumes it.
        const url = new URL(window.location.href);
        url.searchParams.set("batch", staged.batch.batchId);
        window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
        return { ok: true, value: toData(staged.batch, paper) };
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
      flags: (data) => paperFlags(data, orgId).map(({ flag, item }) => ({ id: String(item.position), reason: `${item.label}: ${flag.reason}`, value: item.position })),
      render: ({ data, flag, onChange }) => <PaperFix data={data} onChange={onChange} orgId={orgId} position={flag.value} />,
    },
    review: {
      panel: (data) => paperReviewPanel(data, orgId),
      render: ({ data, onChange }) => (
        <>
          {data.figures && data.figures.unplaced.length > 0 ? (
            <p className="notice notice--warn" role="status">
              {data.figures.placed} of {data.figures.total} pictures sit on a question.{" "}
              {data.figures.unplaced.map((n) => `Figure ${n}`).join(", ")} {data.figures.unplaced.length === 1 ? "was" : "were"} not placed on any question: add {data.figures.unplaced.length === 1 ? "it" : "them"} with Edit where {data.figures.unplaced.length === 1 ? "it belongs" : "they belong"}.
            </p>
          ) : null}
          <PaperReview data={data} onChange={onChange} orgId={orgId} />
        </>
      ),
    },
    approval: mock
      ? {
          mode: "draft",
          approve: async (data): Promise<ImportResult<Receipt>> => {
            const result = await approveMockPaperAction(approval(data), data.settings);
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
    ...(mock
      ? {
          settings: {
            canContinue: settingsReady,
            render: ({ data, onChange }: { data: PaperData; onChange: (data: PaperData) => void }) => <PaperMockSettings data={data} onChange={onChange} />,
          },
          preview: (receipt: Receipt) =>
            receipt.mockId === null ? null : (
              <div className="form-actions">
                <PreviewLink id={receipt.mockId} />
                <Link className="button button--secondary" href={`/admin/mocks/${receipt.mockId}`}>
                  Open the mock to publish it
                </Link>
              </div>
            ),
        }
      : {}),
  };

  return <ImportFlow adapter={adapter} current={current} drop={["batch", "round"]} initial={batch ? toData(batch) : undefined} name={name} title={title} />;
}
