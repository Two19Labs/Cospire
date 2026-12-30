"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { discardPaperAction } from "@/features/question-bank/actions/import-actions";
import { browserStorage } from "@/features/question-bank/components/paper-saved";
import { dropOriginal } from "@/features/question-bank/original-store";
import { clearDraft } from "@/features/question-bank/paper-draft";
import { Button, Dialog } from "@/shared/ui";

// A waiting import's two actions: carry on where it was left, or close it.
// Closing only clears the saved browser work after the server confirms the
// import is gone, the same way the import popup's Discard does.
export function AdminInboxImportActions({ batchId, pending, userId }: { batchId: string; pending: number; userId: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function closeImport() {
    if (closing) return;
    setClosing(true);
    setError(null);
    try {
      const result = await discardPaperAction(batchId);
      if (!result.ok) {
        setError("That import could not be closed. Try again.");
        return;
      }
      await dropOriginal(batchId);
      clearDraft(browserStorage(), userId, batchId);
      setAsking(false);
      router.refresh();
    } catch {
      setError("That import could not be closed. Try again.");
    } finally {
      setClosing(false);
    }
  }

  return (
    <>
      <div className="admin-inbox__actions">
        <Link className="button button--primary" href={`/admin/questions?panel=import&batch=${batchId}`}>
          Carry on
        </Link>
        <Button
          onClick={() => {
            setError(null);
            setAsking(true);
          }}
          variant="secondary"
        >
          Close import
        </Button>
      </div>
      <Dialog onOpenChange={(open) => { if (!open && !closing) setAsking(false); }} open={asking} title="Close this import?">
        <p className="muted">
          {pending === 1 ? "The 1 question" : `The ${pending} questions`} waiting here will be dropped. Questions already in the bank stay.
        </p>
        {error ? <p className="notice notice--error" role="alert">{error}</p> : null}
        <div className="admin-inbox__actions">
          <Button disabled={closing} onClick={() => setAsking(false)} variant="secondary">Keep it</Button>
          <Button disabled={closing} onClick={closeImport} variant="danger">
            {closing ? "Closing…" : "Close import"}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
