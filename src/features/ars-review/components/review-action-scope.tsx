"use client";

import { createContext, useActionState, useContext, type ReactNode } from "react";

import { SubmitButton } from "@/shared/ui";
import { SavedLayerExit } from "@/features/ars/components/saved-layer-exit";
import { ActionToast, useActionOutcome } from "@/shared/ui/action-toast";
import { errorTextFor } from "@/shared/ui/action-state";

import { markSubmissionReviewedAction, recordOfflineRoundAction } from "../actions/review-actions";
import type { ReviewSaveState } from "../review-save-state";

const errors = {
  "earlier-round-first": "Finish the student’s earlier round before recording this outcome.",
  "invalid-request": "That review request was invalid. Reload the page and try again.",
  "offline-save-failed": "That outcome could not be saved. Please try again.",
  "review-failed": "The review could not be saved. Please try again.",
};
type ReviewOperation = "outcome" | "review";
type FormAction = (data: FormData) => void;

interface ReviewContext {
  actions: Record<ReviewOperation, FormAction>;
  feedback: Record<ReviewOperation, { key: number; state: ReviewSaveState | null }>;
  selected?: string;
}

const ReviewActions = createContext<ReviewContext | null>(null);
const inboxParams = ["item", "panel"];

export function ReviewActionScope({ children, selected }: { children: ReactNode; selected?: string }) {
  const [outcome, outcomeAction] = useActionState(recordOfflineRoundAction, null);
  const [review, reviewAction] = useActionState(markSubmissionReviewedAction, null);
  const outcomeFeedback = useActionOutcome([outcome]);
  const reviewFeedback = useActionOutcome([review]);
  const offlineSaved = outcome?.notice === "offline-recorded";

  return (
    <ReviewActions.Provider value={{
      actions: { outcome: outcomeAction, review: reviewAction },
      feedback: { outcome: outcomeFeedback, review: reviewFeedback },
      selected,
    }}>
      <ActionToast key={reviewFeedback.key} message={review?.notice ? "Marked reviewed." : null} />
      <SavedLayerExit
        clear={inboxParams}
        complete={offlineSaved}
        focusId="mentor-inbox-list"
        key={`outcome-${outcomeFeedback.key}`}
        message="Outcome recorded."
      />
      {children}
    </ReviewActions.Provider>
  );
}

export function ReviewActionForm({ children, className, operation }: {
  children: ReactNode | ((state: ReviewSaveState | null) => ReactNode);
  className?: string;
  operation: ReviewOperation;
}) {
  const context = useContext(ReviewActions);
  if (!context) throw new Error("ReviewActionForm requires ReviewActionScope.");
  const { key, state } = context.feedback[operation];
  const item = context.selected ?? "";
  const feedback = state?.item === item ? state : null;
  const message = errorTextFor(feedback?.error, errors);
  return (
    <form action={context.actions[operation]} className={className} key={`${item}-${key}`}>
      <input name="item" type="hidden" value={item} />
      {message ? <p className="notice notice--error" role="alert">{message}</p> : null}
      {typeof children === "function" ? children(feedback) : children}
    </form>
  );
}

export function OfflineOutcomeForm({ first, roundId, studentId }: {
  first: string;
  roundId: number;
  studentId: string;
}) {
  return (
    <ReviewActionForm className="stack-form" operation="outcome">
      {(state) => (
        <>
          <input name="studentId" type="hidden" value={studentId} />
          <input name="roundId" type="hidden" value={roundId} />
          <label className="field">
            <span className="field__label">Outcome</span>
            <select className="input" defaultValue={state?.outcome ?? "completed"} name="outcome">
              <option value="completed">Completed</option>
              <option value="passed">Passed</option>
              <option value="needs_follow_up">Needs follow-up</option>
            </select>
          </label>
          <label className="field">
            <span className="field__label">Note to {first}</span>
            <textarea className="input" defaultValue={state?.note ?? ""} maxLength={2000} name="note" rows={3} />
          </label>
          <div className="mx-review__foot">
            <SubmitButton pendingLabel="Saving…">Record outcome</SubmitButton>
          </div>
        </>
      )}
    </ReviewActionForm>
  );
}
