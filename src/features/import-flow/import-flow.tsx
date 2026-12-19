"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { Button, PanelClose, ScrollPanel, usePanelSaved, WorkPopup } from "@/shared/ui";

import type { ImportFlowAdapter } from "./adapter";
import {
  canReadPart,
  finishPart,
  importSteps,
  nextReviewStep,
  prepareParts,
  previousImportStep,
  readValues,
  runImportTask,
  type ImportResult,
  type ImportStep,
  type PartState,
} from "./flow-state";
import { ReadStep } from "./read-step";
import styles from "./import-flow.module.css";

export type { ImportFlag, ImportFlowAdapter } from "./adapter";
export type { ImportPart, ImportResult } from "./flow-state";

const stepLabel: Record<ImportStep, string> = {
  choose: "Choose",
  read: "Read",
  details: "Missing details",
  fix: "Fix flagged",
  review: "Look over all",
  settings: "Settings",
  approve: "Approve",
  preview: "Preview",
};

interface ImportFlowProps<Source, Part, Value, Data, Flag, Receipt> {
  name: string;
  current: string | string[] | undefined;
  title: string;
  drop?: string[];
  adapter: ImportFlowAdapter<Source, Part, Value, Data, Flag, Receipt>;
  // A read that was already saved on the server (a refresh or a reopened import):
  // the flow starts at the first step after reading instead of at Choose.
  initial?: Data;
}

export function ImportFlow<Source, Part, Value, Data, Flag, Receipt>(
  props: ImportFlowProps<Source, Part, Value, Data, Flag, Receipt>,
) {
  if (props.current !== props.name) return null;
  return <ImportSession key={props.name} {...props} />;
}

function ImportSession<Source, Part, Value, Data, Flag, Receipt>({
  adapter, current, drop, initial, name, title,
}: ImportFlowProps<Source, Part, Value, Data, Flag, Receipt>) {
  const correction = adapter.correction;
  const [draft, setDraft] = useState<{ data: Data } | undefined>(() => (initial === undefined ? undefined : { data: initial }));
  const [step, setStep] = useState<ImportStep>(() => (initial === undefined ? "choose" : nextReviewStep("read", options({ data: initial }))));
  const [source, setSource] = useState<Source>();
  const [parts, setParts] = useState<PartState<Part, Value>[]>([]);
  const [receipt, setReceipt] = useState<{ value: Receipt }>();
  const [activity, setActivity] = useState<string>();
  const [readError, setReadError] = useState<string>();
  const [approvalError, setApprovalError] = useState<string>();
  const [pasteId, setPasteId] = useState<string>();
  const [pasted, setPasted] = useState<Record<string, string>>({});
  // Counts reads that finished, so the popup stops asking "Discard your changes?"
  // for a read the adapter has already saved.
  const [reads, setReads] = useState(0);
  const running = useRef(false);
  const approved = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const reason = useRef<HTMLParagraphElement>(null);
  const focusedView = useRef("choose");

  function options(data: { data: Data } | undefined) {
    return {
      details: data !== undefined && (adapter.details?.needed(data.data) ?? false),
      flagged: data !== undefined && (correction?.flags(data.data).length ?? 0) > 0,
      settings: adapter.settings !== undefined,
      preview: adapter.preview !== undefined,
    };
  }

  const stages = options(draft);
  const visibleStages = { ...stages, details: stages.details || step === "details", flagged: stages.flagged || step === "fix" };
  const steps = importSteps(visibleStages);
  const back = receipt ? undefined : previousImportStep(step, visibleStages);
  // A resumed import has no source or read to go back to.
  const previous = initial !== undefined && (back === "choose" || back === "read") ? undefined : back;
  const busy = activity !== undefined;
  const flag = draft && correction?.flags(draft.data)[0];
  const focusView = step === "fix" ? `fix:${flag?.id ?? ""}` : step === "approve" && receipt ? "approved" : step;

  useLayoutEffect(() => {
    if (focusedView.current === focusView) return;
    focusedView.current = focusView;
    if (content.current) content.current.scrollTop = 0;
    (reason.current ?? heading.current)?.focus();
  }, [focusView]);

  function changeSource(next: Source | undefined) {
    if (Object.is(next, source)) return;
    setSource(next);
    setParts([]);
    setDraft(undefined);
    setReadError(undefined);
    setApprovalError(undefined);
    setPasteId(undefined);
    setPasted({});
  }

  function changeData(data: Data) {
    setDraft({ data });
    setApprovalError(undefined);
  }

  function advance(from: ImportStep, data = draft) {
    setStep(nextReviewStep(from, options(data)));
  }

  async function perform(initial: string, task: (report: (label: string) => void) => Promise<void>) {
    if (running.current) return;
    running.current = true;
    let active = true;
    const report = (label: string) => {
      if (active) setActivity(label || initial);
    };
    report(initial);
    try {
      await task(report);
    } finally {
      active = false;
      running.current = false;
      setActivity(undefined);
    }
  }

  async function finishRead(input: Source, rows: PartState<Part, Value>[], report: (label: string) => void) {
    const values = readValues(rows);
    if (!values) return;
    report("Checking the import…");
    const result = await runImportTask(
      () => adapter.reader.finish(input, values, report),
      "The import checks could not finish. Try the checks again.",
    );
    if (!result.ok) {
      setReadError(result.error);
      return;
    }
    const updated = { data: result.value };
    setDraft(updated);
    setReads((count) => count + 1);
    advance("read", updated);
  }

  async function runPart(
    input: Source,
    rows: PartState<Part, Value>[],
    index: number,
    read: () => ImportResult<Value> | Promise<ImportResult<Value>>,
    method: "read" | "paste",
  ) {
    const part = rows[index];
    const update = (next: PartState<Part, Value>) => rows.map((row, current) => current === index ? next : row);
    setParts(update({ ...part, status: method === "read" ? "reading" : "pasting" }));
    const result = await runImportTask(read, method === "read"
      ? "This part could not be read. Try again."
      : "The pasted text could not be read. Check it and try again.");
    const updated = update(finishPart(part, result));
    setParts(updated);
    // A part that could not be read opens its paste box at once (D2: paste only on failure).
    if (method === "read" && !result.ok && adapter.reader.paste) setPasteId((open) => open ?? part.id);
    return updated;
  }

  function openRead() {
    if (source === undefined || running.current) return;
    setStep("read");
    if (parts.length === 0 && !readError) startRead(source);
  }

  function startRead(input: Source) {
    void perform("Opening the source…", async (report) => {
      setReadError(undefined);
      const planned = await runImportTask(() => adapter.reader.prepare(input, report), "The source could not be opened. Try again.");
      const prepared = planned.ok ? prepareParts<Part, Value>(planned.value) : planned;
      if (!prepared.ok) {
        setReadError(prepared.error);
        return;
      }
      let rows = prepared.value;
      for (const [index, part] of prepared.value.entries()) {
        report(`Reading part ${index + 1} of ${prepared.value.length}`);
        rows = await runPart(input, rows, index, () => adapter.reader.read(input, part, report), "read");
      }
      await finishRead(input, rows, report);
    });
  }

  function recoverPart(id: string, method: "read" | "paste") {
    const index = parts.findIndex((part) => part.id === id);
    const part = parts[index];
    if (source === undefined || !part || !canReadPart(part.status, method)) return;
    const input = source;
    const paste = adapter.reader.paste;
    const text = pasted[id] ?? "";
    if (method === "paste" && (!paste || !text.trim())) return;
    const label = method === "read" ? `Reading part ${index + 1} of ${parts.length}` : `Reading pasted text for ${part.label}…`;
    void perform(label, async (report) => {
      setReadError(undefined);
      const rows = await runPart(input, parts, index, () => {
        if (method === "paste" && paste) return paste(input, part, text, report);
        return adapter.reader.read(input, part, report);
      }, method);
      if (rows[index].status === "done") setPasteId(undefined);
      await finishRead(input, rows, report);
    });
  }

  function retryRead() {
    if (source === undefined) return;
    if (parts.length === 0) {
      startRead(source);
      return;
    }
    const input = source;
    void perform("Checking the import…", async (report) => {
      setReadError(undefined);
      await finishRead(input, parts, report);
    });
  }

  function approve() {
    if (!draft || approved.current || stages.details || stages.flagged || adapter.settings?.canContinue(draft.data) === false) return;
    void perform("Approving the import…", async () => {
      setApprovalError(undefined);
      const result = await runImportTask(
        () => adapter.approval.approve(draft.data, adapter.approval.mode),
        "The approval could not be confirmed. Try again.",
      );
      if (!result.ok) {
        setApprovalError(result.error);
        return;
      }
      approved.current = true;
      setReceipt({ value: result.value });
      if (adapter.preview) setStep("preview");
    });
  }

  function updateCorrection(data: Data) {
    changeData(data);
    const updated = options({ data });
    if (updated.details || !updated.flagged) advance("fix", { data });
  }

  const approveLabel = adapter.approval.mode === "draft" ? "Approve as draft" : "Approve";
  const reviewPanel = draft && step === "review" ? adapter.review.panel?.(draft.data) : undefined;
  const backButton = previous
    ? <Button disabled={busy} onClick={() => setStep(previous)} variant="secondary">Back</Button>
    : null;

  return (
    <WorkPopup
      current={current}
      drop={drop}
      name={name}
      title={title}
      steps={(
        <ol aria-label="Import steps" className={styles.steps}>
          {steps.map((item) => <li aria-current={item === step ? "step" : undefined} key={item}>{stepLabel[item]}</li>)}
        </ol>
      )}
    >
      <MarkSaved at={reads} />
      <div className={styles.layout}>
        <h3 className={styles.heading} key={step} ref={heading} tabIndex={-1}>
          {step === "approve" && receipt ? "Import approved" : stepLabel[step]}
        </h3>
        <div className={styles.content} ref={content}>
          {step === "choose" ? adapter.choose({ source, onChange: changeSource }) : null}
          {step === "read" ? (
            <ReadStep
              activity={activity}
              error={readError}
              onPaste={(id, text) => setPasted((saved) => ({ ...saved, [id]: text }))}
              onRecover={recoverPart}
              onRetry={retryRead}
              pasteId={pasteId}
              pasted={pasted}
              pasteHelp={source !== undefined && adapter.reader.pasteHelp ? (part) => adapter.reader.pasteHelp?.(source, part) : undefined}
              parts={parts}
              ready={draft !== undefined}
              setPasteId={adapter.reader.paste ? setPasteId : undefined}
            />
          ) : null}
          {draft && adapter.details && (stages.details || step === "details") ? (
            <div className={step === "details" ? undefined : styles.hidden}>
              {adapter.details.render({
                data: draft.data,
                onDone: (data) => {
                  if (step !== "details") return;
                  changeData(data);
                  advance("details", { data });
                },
              })}
            </div>
          ) : null}
          {step === "fix" && draft && correction && flag ? (
            <div>
              <p className={styles.reason} ref={reason} tabIndex={-1}>{flag.reason}</p>
              <div key={flag.id}>
                {correction.render({ data: draft.data, flag, onChange: updateCorrection })}
              </div>
            </div>
          ) : null}
          {step === "review" && draft ? (
            <ScrollPanel {...reviewPanel} height="100%" label="Imported items">
              {adapter.review.render({ data: draft.data, onChange: changeData })}
            </ScrollPanel>
          ) : null}
          {step === "settings" && draft ? adapter.settings?.render({ data: draft.data, onChange: changeData }) : null}
          {step === "approve" && !receipt ? (
            <>
              <p>{adapter.approval.mode === "draft" ? "Approve this import as a draft." : "Approve this import."}</p>
              {activity ? <p role="status">{activity}</p> : null}
              {approvalError ? <p role="alert">{approvalError}</p> : null}
            </>
          ) : null}
          {receipt ? (
            <>
              <ApprovalSaved />
              <div role="status">{adapter.approval.summary(receipt.value)}</div>
              {step === "preview" ? adapter.preview?.(receipt.value) : null}
            </>
          ) : null}
        </div>
        <div className={styles.actions}>
          {backButton}
          {step === "choose" ? <Button disabled={source === undefined} onClick={openRead}>{parts.length > 0 || readError ? "Resume reading" : "Read"}</Button> : null}
          {step === "read" && draft ? <Button onClick={() => advance("read")}>Continue</Button> : null}
          {step === "review" ? <Button onClick={() => advance("review")}>Continue</Button> : null}
          {step === "settings" && draft && adapter.settings ? (
            <Button disabled={!adapter.settings.canContinue(draft.data)} onClick={() => advance("settings")}>Continue</Button>
          ) : null}
          {step === "approve" && !receipt ? (
            <Button aria-busy={busy} aria-disabled={busy} onClick={approve}>{busy ? "Approving…" : approveLabel}</Button>
          ) : null}
          {receipt ? <PanelClose>Done</PanelClose> : null}
        </div>
      </div>
    </WorkPopup>
  );
}

function MarkSaved({ at }: { at: number }) {
  const markSaved = usePanelSaved();
  useEffect(markSaved, [markSaved, at]);
  return null;
}

function ApprovalSaved() {
  const markSaved = usePanelSaved();
  useEffect(markSaved, [markSaved]);
  return null;
}
