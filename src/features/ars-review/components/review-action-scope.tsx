"use client";

import { createContext, useContext, type ReactNode } from "react";

import { useSaveAction } from "@/shared/ui/action-toast";

import { markSubmissionReviewedAction, recordOfflineRoundAction } from "../actions/review-actions";

const errors = {
  "earlier-round-first": "Finish the student’s earlier round before recording this outcome.",
  "invalid-request": "That review request was invalid. Reload the page and try again.",
  "offline-save-failed": "That outcome could not be saved. Please try again.",
  "review-failed": "The review could not be saved. Please try again.",
};
const messages = { "offline-recorded": "Outcome recorded.", reviewed: "Marked reviewed." };
type ReviewOperation = "outcome" | "review";
type FormAction = (data: FormData) => void;
const ReviewActions = createContext<{ actions: Record<ReviewOperation, FormAction>; outcomeError: ReactNode } | null>(null);

export function ReviewActionScope({ children }: { children: ReactNode }) {
  const [outcomeAction, outcome] = useSaveAction(recordOfflineRoundAction, { errors, messages });
  const [reviewAction, review] = useSaveAction(markSubmissionReviewedAction, { errors, messages });

  return (
    <ReviewActions.Provider value={{ actions: { outcome: outcomeAction, review: reviewAction }, outcomeError: outcome.error }}>
      {review.toast}
      {outcome.toast}
      {review.error}
      {children}
    </ReviewActions.Provider>
  );
}

export function ReviewActionForm({ children, className, operation }: {
  children: ReactNode;
  className?: string;
  operation: ReviewOperation;
}) {
  const context = useContext(ReviewActions);
  if (!context) throw new Error("ReviewActionForm requires ReviewActionScope.");
  return (
    <form action={context.actions[operation]} className={className}>
      {operation === "outcome" ? context.outcomeError : null}
      {children}
    </form>
  );
}
