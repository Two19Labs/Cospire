import { useCallback, useId, useLayoutEffect, useRef, type ReactNode } from "react";

import { Button } from "@/shared/ui/button";

import type { ImportPart, PartState } from "./flow-state";
import styles from "./import-flow.module.css";

const statusLabel = {
  waiting: "Waiting",
  reading: "Reading",
  pasting: "Reading pasted text",
  failed: "Needs attention",
  done: "Read",
};

interface ReadStepProps<Part, Value> {
  activity?: string;
  error?: string;
  parts: readonly PartState<Part, Value>[];
  ready: boolean;
  onRetry: () => void;
  onRecover: (id: string, method: "read" | "paste") => void;
  setPasteId?: (id: string | undefined) => void;
  pasteId?: string;
  pasted: Record<string, string>;
  onPaste: (id: string, text: string) => void;
  pasteHelp?: (part: ImportPart<Part>) => ReactNode;
}

export function ReadStep<Part, Value>({
  activity, error, parts, ready, onRetry, onRecover, setPasteId, pasteId, pasted, onPaste, pasteHelp,
}: ReadStepProps<Part, Value>) {
  const fieldId = useId();
  const status = useRef<HTMLParagraphElement>(null);
  const cancelledPaste = useRef<string>(undefined);
  const focusPasteField = useCallback((field: HTMLTextAreaElement | null) => field?.focus(), []);
  const completed = parts.filter(({ status }) => status === "done").length;
  const busy = activity !== undefined;
  const checking = busy && completed === parts.length;

  useLayoutEffect(() => {
    if (pasteId !== undefined || cancelledPaste.current === undefined) return;
    document.getElementById(`${fieldId}-paste-${encodeURIComponent(cancelledPaste.current)}`)?.focus();
    cancelledPaste.current = undefined;
  }, [fieldId, pasteId]);

  function recover(id: string, method: "read" | "paste") {
    status.current?.focus();
    onRecover(id, method);
  }

  return (
    <div className={styles.read}>
      {busy || parts.length > 0 ? <progress aria-label="Parts read" max={parts.length || 1} value={checking ? undefined : completed} /> : null}
      <p ref={status} role="status" tabIndex={-1}>
        {activity ?? (ready ? "Reading complete" : parts.length > 0 ? `${completed} of ${parts.length} parts read` : null)}
      </p>
      {error ? (
        <div>
          <p role="alert">{error}</p>
          <Button disabled={busy} onClick={() => {
            status.current?.focus();
            onRetry();
          }} variant="secondary">
            {parts.length === 0 ? "Try reading again" : "Try checks again"}
          </Button>
        </div>
      ) : null}
      {parts.length > 0 ? (
        <ul className={styles.parts}>
          {parts.map((part) => (
            <li key={part.id}>
              <div className={styles.partStatus}>
                <strong>{part.label}</strong>
                <span>{statusLabel[part.status]}</span>
              </div>
              {part.status === "failed" ? (
                <>
                  <p role="alert">{part.error}</p>
                  <div className="form-actions">
                    <Button disabled={busy} onClick={() => recover(part.id, "read")} variant="secondary">
                      Try again
                    </Button>
                    {setPasteId && pasteId !== part.id ? (
                      <Button
                        disabled={busy}
                        id={`${fieldId}-paste-${encodeURIComponent(part.id)}`}
                        onClick={() => setPasteId(part.id)}
                        variant="secondary"
                      >
                        Paste by hand
                      </Button>
                    ) : null}
                  </div>
                </>
              ) : null}
              {setPasteId && pasteId === part.id && (part.status === "failed" || part.status === "pasting" || part.status === "reading") ? (
                <form className="stack-form" onSubmit={(event) => {
                  event.preventDefault();
                  recover(part.id, "paste");
                }}>
                  {pasteHelp?.(part)}
                  <label className="field" htmlFor={fieldId}>
                    <span className="field__label">Text for {part.label}</span>
                    <textarea
                      className="input"
                      disabled={busy}
                      id={fieldId}
                      onChange={(event) => onPaste(part.id, event.target.value)}
                      ref={focusPasteField}
                      required
                      value={pasted[part.id] ?? ""}
                    />
                  </label>
                  <div className="form-actions">
                    <Button disabled={busy} onClick={() => {
                      cancelledPaste.current = part.id;
                      setPasteId(undefined);
                    }} variant="secondary">Cancel</Button>
                    <Button disabled={busy || !pasted[part.id]?.trim()} type="submit">Use pasted text</Button>
                  </div>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
