"use client";

import { createContext, useContext, useActionState } from "react";

import { SubmitButton } from "@/shared/ui";

import type { ActionState } from "../action-state";
import { saveMockAction, setMockStatusAction } from "../actions/mock-actions";
import { mockFormId } from "../mock-form";
import { ActionToast, useActionOutcome } from "./action-toast";

interface MockActionsValue {
  error: string | null;
  mockId: number | null;
  published: boolean;
  saveAction: (formData: FormData) => void;
  statusAction: (formData: FormData) => void;
  toastKey: number;
  toastMessage: string | null;
}

const MockActionsContext = createContext<MockActionsValue | null>(null);

function useMockActions(): MockActionsValue {
  const value = useContext(MockActionsContext);
  if (!value) throw new Error("Mock actions must sit inside MockActionsProvider.");
  return value;
}

export function MockActionsProvider({
  children,
  errors,
  mockId,
  published,
  toasts,
}: {
  children: React.ReactNode;
  errors: Record<string, string>;
  mockId: number | null;
  published: boolean;
  toasts: Record<string, string>;
}) {
  const [saveState, saveAction] = useActionState(saveMockAction, null);
  const [statusState, statusAction] = useActionState(setMockStatusAction, null);
  const outcome = useActionOutcome<ActionState>([saveState, statusState]);
  const notice = outcome.state?.notice;
  const toastMessage = notice && Object.hasOwn(toasts, notice) ? toasts[notice] : null;
  const errorCode = outcome.state?.error;
  const error = errorCode && Object.hasOwn(errors, errorCode) ? errors[errorCode] : null;

  return (
    <MockActionsContext.Provider
      value={{ error, mockId, published, saveAction, statusAction, toastKey: outcome.key, toastMessage }}
    >
      {children}
    </MockActionsContext.Provider>
  );
}

export function MockEditorActions() {
  const { mockId, published, saveAction, statusAction } = useMockActions();
  return (
    <>
      {/* The save form lives here, beside its button; the fields of steps 1
          to 3 name it with `form=`. */}
      <form action={saveAction} id={mockFormId}>
        {mockId !== null ? <input name="mockId" type="hidden" value={mockId} /> : null}
        <SubmitButton pendingLabel="Saving…" variant="ghost">{published ? "Save changes" : "Save draft"}</SubmitButton>
      </form>
      {/* D41. Its own form: publishing is one field and must not carry, or be
          blocked by, the whole paper. A draft is invisible to students
          everywhere -- the database decides that, not this screen. */}
      {mockId !== null ? (
        <form action={statusAction}>
          <input name="mockId" type="hidden" value={mockId} />
          <input name="status" type="hidden" value={published ? "draft" : "published"} />
          <SubmitButton pendingLabel={published ? "Returning to draft…" : "Publishing…"} variant={published ? "secondary" : "primary"}>
            {published ? "Return to draft" : "Publish"}
          </SubmitButton>
        </form>
      ) : null}
    </>
  );
}

export function MockEditorFeedback() {
  const { error, toastKey, toastMessage } = useMockActions();
  return (
    <>
      <ActionToast key={toastKey} message={toastMessage} />
      {error ? <p className="notice notice--error" role="alert">{error}</p> : null}
    </>
  );
}
