"use client";

import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { Icon } from "@/features/auth/components/icon";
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
  waitingPart,
  type ImportPart,
  type ImportResult,
  type ImportStep,
  type PartState,
} from "./flow-state";
import { ReadStep } from "./read-step";
import styles from "./import-flow.module.css";

export type { ImportFlag, ImportFlowAdapter } from "./adapter";
export type { ImportPart, ImportResult } from "./flow-state";

interface ImportStepContextValue {
  // The flow's own Back handler, so a step that owns its footer can show Back.
  back?: () => void;
  // The id the missing-details form gives itself, for the flow's submit button.
  detailsFormId: string;
}

const ImportStepContext = createContext<ImportStepContextValue | null>(null);

export function useImportStepContext(): ImportStepContextValue | null {
  return useContext(ImportStepContext);
}

const genericLabels: Record<ImportStep, string> = {
  choose: "Choose",
  read: "Read",
  details: "Missing details",
  fix: "Fix flagged",
  review: "Look over all",
  settings: "Settings",
  approve: "Approve",
  preview: "Preview",
};

// The copy-and-paste paper flow's stepper (D9): the prototype's seven steps.
const paperLabels: Record<ImportStep, string> = {
  choose: "Load paper",
  read: "Copy and paste",
  details: "Missing details",
  fix: "Fix flagged",
  review: "Review",
  settings: "Settings",
  approve: "Approve",
  preview: "Preview",
};

const paperStages = ["Import paper", "Review paper", "Finish"];
const paperStageByStep: Record<ImportStep, number> = {
  choose: 0, read: 0, details: 1, fix: 1, review: 1, settings: 2, approve: 2, preview: 2,
};

interface ImportFlowProps<Source, Part, Value, Data, Flag, Receipt> {
  name: string;
  compactPaperSteps?: boolean;
  current: string | string[] | undefined;
  title: string;
  drop?: string[];
  adapter: ImportFlowAdapter<Source, Part, Value, Data, Flag, Receipt>;
  // A read that was already saved on the server (a refresh or a reopened import):
  // the flow starts at the first step after reading instead of at Choose.
  initial?: Data;
  // The step to open `initial` on, when it still fits.
  initialStep?: ImportStep;
  // Told of every change to the step or the data, from the first read until approval.
  onProgress?: (step: ImportStep, data: Data) => void;
  // Shown in the footer on steps that have no status of their own.
  status?: React.ReactNode;
}

export function ImportFlow<Source, Part, Value, Data, Flag, Receipt>(
  props: ImportFlowProps<Source, Part, Value, Data, Flag, Receipt>,
) {
  if (props.current !== props.name) return null;
  return <ImportSession key={props.name} {...props} />;
}

function ImportSession<Source, Part, Value, Data, Flag, Receipt>({
  adapter, compactPaperSteps, current, drop, initial, initialStep, name, onProgress, status, title,
}: ImportFlowProps<Source, Part, Value, Data, Flag, Receipt>) {
  const correction = adapter.correction;
  const [draft, setDraft] = useState<{ data: Data } | undefined>(() => (initial === undefined ? undefined : { data: initial }));
  const [step, setStep] = useState<ImportStep>(() => {
    if (initial === undefined) return "choose";
    const at = options({ data: initial });
    const fits = initialStep !== undefined && initialStep !== "choose" && initialStep !== "read"
      && importSteps(at).includes(initialStep)
      && (!at.details || initialStep === "details")
      && (!at.flagged || (initialStep !== "settings" && initialStep !== "approve"));
    if (fits) return initialStep;
    return compactPaperSteps ? (at.details ? "details" : "review") : nextReviewStep("read", at);
  });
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
  const detailsFormId = useId();
  const running = useRef(false);
  const approved = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const reason = useRef<HTMLParagraphElement>(null);
  const focusedView = useRef("choose");
  const validationSeq = useRef(0);
  const validationTokens = useRef(new Map<string, number>());

  const labels = adapter.reader.manual ? paperLabels : genericLabels;
  const manual = adapter.reader.manual === true;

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
  const back = receipt
    ? undefined
    : compactPaperSteps && step === "settings" ? "review" : compactPaperSteps && step === "review" ? undefined : previousImportStep(step, visibleStages);
  // After staging V2, keep working on the same batch. Returning to the paste
  // step would submit a new batch and replace the edits held in this session.
  const staged = initial !== undefined || (compactPaperSteps && draft !== undefined);
  const previous = staged && (back === "choose" || back === "read") ? undefined : back;
  const busy = activity !== undefined;
  const flag = draft && correction?.flags(draft.data)[0];
  const focusView = step === "fix" ? `fix:${flag?.id ?? ""}` : step === "approve" && receipt ? "approved" : step;
  // The prototype's seven-step bar: Load paper through Approve (Preview shows
  // after approval, not as an extra step).
  const barSteps = steps.filter((item) => item !== "preview");
  const barLabels = compactPaperSteps ? paperStages : barSteps.map((item) => labels[item]);
  const currentIndex = compactPaperSteps ? paperStageByStep[step] : step === "preview" ? barSteps.length : barSteps.indexOf(step);
  const savingFromSettings = compactPaperSteps && step === "settings";

  const readDone = parts.filter((part) => part.status === "done").length;
  const allRead = parts.length > 0 && readDone === parts.length;

  useLayoutEffect(() => {
    if (focusedView.current === focusView) return;
    focusedView.current = focusView;
    if (content.current) content.current.scrollTop = 0;
    (reason.current ?? heading.current)?.focus();
  }, [focusView]);

  useEffect(() => {
    if (draft && !receipt && step !== "choose" && step !== "read") onProgress?.(step, draft.data);
  }, [draft, step, receipt, onProgress]);

  function changeSource(next: Source | undefined) {
    if (Object.is(next, source)) return;
    validationTokens.current.clear();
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
    // V2: missing details get their own step first, when the paper lacks them;
    // flags are fixed inside Review.
    if (compactPaperSteps && from !== "settings") {
      const details = from !== "review" && from !== "details" && data !== undefined && (adapter.details?.needed(data.data) ?? false);
      setStep(from === "review" ? "settings" : details ? "details" : "review");
      return;
    }
    setStep(nextReviewStep(from, options(data)));
  }

  // The stepper's own Back and Continue swap steps in place; nothing here
  // redirects, so a Back or a Continue answers on the click.
  function goBack() {
    if (previous) setStep(previous);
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

  function openRead(next?: Source) {
    const input = next ?? source;
    if (input === undefined || running.current) return;
    const changed = next !== undefined && !Object.is(next, source);
    setStep("read");
    if (changed || parts.length === 0) {
      if (manual) startPrepare(input);
      else startRead(input);
    }
  }

  function startPrepare(input: Source) {
    void perform("Opening the paper…", async (report) => {
      setReadError(undefined);
      const planned = await runImportTask(() => adapter.reader.prepare(input, report), "The source could not be opened. Try again.");
      const prepared = planned.ok ? prepareParts<Part, Value>(planned.value) : planned;
      if (!prepared.ok) {
        setReadError(prepared.error);
        return;
      }
      setParts(prepared.value);
    });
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

  // A pasted part validates itself on every edit. Each validation carries a
  // token, so a slower earlier answer can never overwrite a newer one.
  function editPart(part: ImportPart<Part>, text: string) {
    const input = source;
    if (input === undefined) return;
    setPasted((saved) => ({ ...saved, [part.id]: text }));
    setReadError(undefined);
    const token = ++validationSeq.current;
    validationTokens.current.set(part.id, token);
    const update = (next: PartState<Part, Value>) => {
      if (validationTokens.current.get(part.id) !== token) return;
      setParts((rows) => rows.map((row) => (row.id === part.id ? next : row)));
    };

    if (!text.trim()) {
      update(waitingPart(part));
      return;
    }
    const validate = adapter.reader.paste;
    if (!validate) {
      update(finishPart(part, { ok: false, error: "Pasting is not available for this import." }));
      return;
    }
    let outcome: ImportResult<Value> | Promise<ImportResult<Value>>;
    try {
      outcome = validate(input, part, text, () => {});
    } catch {
      update(finishPart(part, { ok: false, error: "The pasted text could not be read. Check it and try again." }));
      return;
    }
    if (outcome instanceof Promise) {
      update({ ...waitingPart(part), status: "pasting" });
      void outcome.then(
        (result) => update(finishPart(part, result)),
        () => update(finishPart(part, { ok: false, error: "The pasted text could not be read. Check it and try again." })),
      );
      return;
    }
    update(finishPart(part, outcome));
  }

  function continueManual() {
    if (source === undefined || running.current) return;
    if (parts.length === 0 || parts.some((part) => part.status !== "done")) return;
    const input = source;
    setReadError(undefined);
    void perform("Checking the import…", async (report) => {
      await finishRead(input, parts, report);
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
    if (manual) {
      if (parts.length === 0) startPrepare(source);
      else continueManual();
      return;
    }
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
  const review = draft && step === "review" ? (
    <ScrollPanel {...reviewPanel} height="100%" label="Imported items">
      {adapter.review.render({ data: draft.data, onChange: changeData })}
    </ScrollPanel>
  ) : null;
  const backButton = previous
    ? <Button disabled={busy} onClick={goBack} variant="secondary">Back</Button>
    : null;
  const headingText = step === "approve" && receipt
    ? "Import approved"
    : step === "choose" && manual
      ? "Load the paper"
      : labels[step];
  const readStatus = parts.length === 1 ? (allRead ? "Answer read" : "Waiting for the answer") : parts.length > 0 ? (
    <><strong>{readDone} of {parts.length}</strong> part{parts.length === 1 ? "" : "s"} read</>
  ) : null;
  const footerStatus = step === "read" && manual ? (activity ?? readStatus) : null;

  return (
    <WorkPopup
      current={current}
      drop={drop}
      name={name}
      title={title}
      steps={(
        <ol aria-label="Import steps" className={styles.steps}>
          {barLabels.map((label, index) => {
            const current = index === currentIndex;
            const done = !current && index < currentIndex;
            return (
              <li
                aria-current={current ? "step" : undefined}
                className={current ? styles.currentStep : done ? styles.doneStep : undefined}
                key={label}
              >
                <span className={styles.stepDot}>{done ? <Icon name="check" /> : index + 1}</span>
                <span>{label}</span>
              </li>
            );
          })}
        </ol>
      )}
    >
      <MarkSaved at={reads} />
      <ImportStepContext.Provider value={{ back: previous ? goBack : undefined, detailsFormId }}>
        <div className={styles.layout}>
          <h3 className="visually-hidden" key={step} ref={heading} tabIndex={-1}>
            {headingText}
          </h3>
          <div className={styles.content} ref={content}>
          {step === "choose" ? adapter.choose({ source, onChange: changeSource, onContinue: openRead }) : null}
          {step === "read" ? (
            <ReadStep
              activity={activity}
              error={readError}
              intro={source !== undefined && adapter.reader.intro ? adapter.reader.intro(source) : undefined}
              manual={manual}
              onEdit={editPart}
              onPaste={(id, text) => setPasted((saved) => ({ ...saved, [id]: text }))}
              onRecover={recoverPart}
              onRetry={retryRead}
              pasteId={pasteId}
              pasted={pasted}
              pasteHelp={source !== undefined && adapter.reader.pasteHelp ? (part) => adapter.reader.pasteHelp?.(source, part) : undefined}
              parts={parts}
              ready={draft !== undefined}
              setPasteId={adapter.reader.paste && !manual ? setPasteId : undefined}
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
              <p className="visually-hidden" ref={reason} tabIndex={-1}>{flag.reason}</p>
              <div key={flag.id}>
                {correction.render({ data: draft.data, flag, onChange: updateCorrection })}
              </div>
            </div>
          ) : null}
          {review}
          {step === "settings" && draft ? adapter.settings?.render({ data: draft.data, onChange: changeData }) : null}
          {savingFromSettings && approvalError ? <p role="alert">{approvalError}</p> : null}
          {savingFromSettings && activity ? <p role="status">{activity}</p> : null}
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
            <div className={styles.actionStart}>{backButton}</div>
            <div aria-live="polite" className={styles.actionStatus}>{footerStatus ?? status}</div>
            <div className={styles.actionEnd}>
              {step === "choose" ? (
                <Button disabled={source === undefined || busy} onClick={() => openRead()}>
                  {manual ? "Continue" : parts.length > 0 || readError ? "Resume reading" : "Read"}
                </Button>
              ) : null}
              {step === "read" ? (
                manual ? (
                  <Button
                    aria-busy={busy}
                    aria-disabled={busy}
                    disabled={!allRead || busy}
                    onClick={continueManual}
                  >
                    {busy ? "Checking…" : "Continue"}
                  </Button>
                ) : draft ? <Button onClick={() => advance("read")}>Continue</Button> : null
              ) : null}
              {step === "details" && draft && adapter.details ? (
                <Button form={detailsFormId} type="submit">Continue</Button>
              ) : null}
              {step === "review" ? (
                compactPaperSteps ? (
                  <Button disabled={stages.details || stages.flagged} onClick={() => advance("review")}>
                    {stages.details || stages.flagged ? "Resolve the marked issues to continue" : "Continue to Finish"}
                  </Button>
                ) : <Button onClick={() => advance("review")}>Continue</Button>
              ) : null}
              {savingFromSettings && draft && adapter.settings && !receipt ? (
                <Button disabled={busy || stages.details || stages.flagged || !adapter.settings.canContinue(draft.data)} onClick={approve}>
                  {busy ? "Saving…" : "Save as draft"}
                </Button>
              ) : null}
              {step === "settings" && !savingFromSettings && draft && adapter.settings ? (
                <Button disabled={!adapter.settings.canContinue(draft.data)} onClick={() => advance("settings")}>Continue</Button>
              ) : null}
              {step === "approve" && !receipt ? (
                <Button aria-busy={busy} aria-disabled={busy} onClick={approve}>{busy ? "Approving…" : approveLabel}</Button>
              ) : null}
              {receipt ? <PanelClose>Done</PanelClose> : null}
            </div>
          </div>
      </div>
      </ImportStepContext.Provider>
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
