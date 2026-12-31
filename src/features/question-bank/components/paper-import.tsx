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
import { dropOriginal, keepOriginal } from "../original-store";
import { clearDraft } from "../paper-draft";
import {
  defaultPaperSettings,
  fillDefaults,
  nameKey,
  paperSections,
  pendingItems,
  toLookAt,
  type PaperBatch,
  type PaperData,
} from "../paper-import";
import type { PaperApprovalInput } from "../queries/paper-approve";
import type { ImportBatchSummary } from "../queries/list-imports";
import { defaultTopicTestSettings, topicTestSettingsReady } from "../topic-test";
import { MissingDetailsStrip } from "./missing-details-step";
import { PaperMockSettings, settingsReady } from "./paper-mock-settings";
import { PaperFinish, paperFinishFacts } from "./paper-finish";
import { PaperReview } from "./paper-review";
import { browserStorage, PaperSavedNote, usePaperProgress } from "./paper-saved";
import { PreviewLink } from "./mock-editor-actions";
import { type ExtractedPaper, WordUploadField } from "./word-upload-field";
import styles from "./paper-import.module.css";

// A paper imported in one popup (M2): load the file, copy the prompt and each
// part of the paper into a chat assistant and paste the reply back; check every
// question, with what needs a look first; publish. The same flow serves three imports, told apart by `mode`:
//   bank  the questions go straight to the bank;
//   mock  they also become a draft mock, with its settings as one more step;
//   topic they also become a published topic test appended to a module.
//
// The model's whole answer is pasted in one box and validates itself as it is
// pasted; Continue stages it on the server before anything else happens. The popup's address then carries its batch, so a refresh or a
// closed popup picks it up where it was left.

type Receipt = { approved: number; questions: number; left: number; linked: number; mockId: number | null };

// A passage or table is stored as a row of its own but is not a question.
const setsIn = (data: PaperData) => data.items.filter((item) => item.parsed?.type === "di_stimulus" && !item.skipped).length;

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
  const data = fillDefaults({
    ...batch,
    figures: paper && Object.keys(paper.figurePaths).length > 0
      ? { ...figurePlacement(batch.items, paper.figurePaths), dismissed: [], paths: paper.figurePaths }
      : undefined,
    sourceText: paper?.text || batch.sourceText || undefined,
    settings: defaultPaperSettings("", []),
  });
  return {
    ...data,
    settings: topic
      ? defaultTopicTestSettings(batch.documentName || "Topic test")
      : defaultPaperSettings(batch.documentName || "New mock", paperSections(data.items)),
  };
}

function approval(data: PaperData): PaperApprovalInput {
  // A section named and then no longer used is not created.
  const used = new Set(data.items.map((item) => (item.skipped ? "" : nameKey(item.parsed?.sectionName ?? ""))));
  return {
    batchId: data.batchId,
    items: data.items
      .filter((item) => item.status === "pending_review")
      .map(({ decision, parsed, position, skipped }) => ({ decision, parsed, position, skipped })),
    newSections: data.newSections.filter((name) => used.has(nameKey(name))),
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
                <PanelLink extra={{ batch: batch.batchId }} kind="work" name={panel} title="Import a paper">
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

export function PaperImport({ batch, current, mode, moduleId, orgId, prompt, recent, roundId, roundName, userId }: PaperImportProps) {
  const topic = mode === "topic";
  const mock = mode === "mock";
  const name = mock ? "import-paper" : topic ? "import-topic" : "import";
  const title = topic ? "Import a paper as a topic test" : mock ? "Import a paper as a mock" : "Import a paper";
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
        : "Paste the whole answer. Without the original file, check picture placement and order against your copy.",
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
    review: {
      outstanding: (data) => toLookAt(data, orgId).length,
      render: ({ data, onChange }) => <PaperReview data={data} onChange={onChange} onQuestion={onQuestion} orgId={orgId} start={progress.question.current} />,
    },
    approval: topic
      ? {
          mode: "direct",
          label: "Publish to the module",
          approve: async (data): Promise<ImportResult<Receipt>> => {
            if (moduleId === undefined) return { ok: false, error: "Open this import from the module that should hold the topic test." };
            const result = await approveTopicPaperAction(approval(data), data.settings, moduleId);
            if (result.ok) {
              finish(data.batchId);
              await dropOriginal(data.batchId);
            }
            return result.ok ? { ok: true, value: { approved: result.approved, questions: result.approved + result.linked - setsIn(data), left: result.left, linked: result.linked, mockId: result.mockId } } : { ok: false, error: result.error };
          },
          summary: (receipt) => (
            <p>
              Topic test published and added to the module. {receipt.questions} {receipt.questions === 1 ? "question is" : "questions are"} in the bank
              {receipt.left > 0 ? `; ${receipt.left} left out` : ""}.
            </p>
          ),
        }
      : mock
        ? {
            mode: "draft",
            label: "Save as draft",
            approve: async (data): Promise<ImportResult<Receipt>> => {
              const result = await approveMockPaperAction(approval(data), data.settings);
              if (result.ok) {
                finish(data.batchId);
                await dropOriginal(data.batchId);
              }
              return result.ok ? { ok: true, value: { approved: result.approved, questions: result.approved + result.linked - setsIn(data), left: result.left, linked: result.linked, mockId: result.mockId } } : { ok: false, error: result.error };
            },
            summary: (receipt) => (
              <p>
                Mock saved as a draft no student can see. {receipt.questions} {receipt.questions === 1 ? "question is" : "questions are"} in the bank
                {receipt.left > 0 ? `; ${receipt.left} left out` : ""}.
              </p>
            ),
          }
        : {
            mode: "direct",
            label: "Add to the bank",
            approve: async (data): Promise<ImportResult<Receipt>> => {
              const result = await approvePaperAction(approval(data));
              if (result.ok) finish(data.batchId);
              if (result.ok && data.items.every((item) => !item.skipped)) await dropOriginal(data.batchId);
              return result.ok ? { ok: true, value: { approved: result.approved, questions: result.approved + result.linked - setsIn(data), left: result.left, linked: result.linked, mockId: null } } : { ok: false, error: result.error };
            },
            summary: (receipt) => (
              <p>
                {receipt.questions} {receipt.questions === 1 ? "question" : "questions"} added to the bank
                {receipt.linked > 0 ? ` (${receipt.linked} already there, linked)` : ""}
                {receipt.left > 0 ? `; ${receipt.left} left out` : ""}.
              </p>
            ),
          },
    settings: {
      canContinue: (data) =>
        paperFinishFacts(data).questions.length > 0 && (!mock && !topic ? true : topic ? topicTestSettingsReady(data.settings) : settingsReady(data)),
      render: ({ data, onChange }) => (
        <div className="stack-form">
          <MissingDetailsStrip data={data} onChange={onChange} />
          <PaperFinish bank={!mock && !topic} data={data} onChange={onChange} />
          {mock || topic ? <PaperMockSettings data={data} onChange={onChange} topicTest={topic} /> : null}
        </div>
      ),
    },
    preview: mock || topic
      ? (receipt) =>
          receipt.mockId === null ? null : (
            <div className="form-actions">
              <PreviewLink id={receipt.mockId} />
              <Link className="button button--secondary" href={`/admin/mocks/${receipt.mockId}`}>
                {topic ? "Open the topic test" : "Open the mock to publish it"}
              </Link>
            </div>
          )
      : undefined,
  };

  const note = <PaperSavedNote gone={opened.gone} onStartAgain={progress.startAgain} status={progress.status} unsigned={opened.unsigned} />;
  return (
    <ImportFlow
      adapter={adapter}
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
  );
}
