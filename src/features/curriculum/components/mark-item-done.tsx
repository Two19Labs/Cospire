"use client";

import { Icon } from "@/features/auth/components/icon";
import { SubmitButton } from "@/shared/ui";
import { useSaveAction } from "@/shared/ui/action-toast";

import { markTextReadAction } from "../actions/record-progress";

const errors = { failed: "That item could not be marked as done. Please try again." };
const messages = { completed: "Marked as done" };

export function MarkItemDone({ courseId, done, itemId, moduleId, reading = false }: {
  courseId: number;
  done: boolean;
  itemId: number;
  moduleId: number | null;
  reading?: boolean;
}) {
  const [action, outcome] = useSaveAction(markTextReadAction, {
    errors, messages: reading ? { completed: "Marked as read" } : messages,
  });
  return (
    <>
      {done ? (
        <span className="pill moss"><Icon name="check" /> {reading ? "Marked as read" : "Marked as done"}</span>
      ) : (
        <form action={action}>
          <input name="courseId" type="hidden" value={courseId} />
          <input name="itemId" type="hidden" value={itemId} />
          {moduleId === null ? null : <input name="moduleId" type="hidden" value={moduleId} />}
          <SubmitButton pendingLabel="Saving…">{reading ? "Mark as read" : "Mark as done"}</SubmitButton>
        </form>
      )}
      {outcome.error}
      {outcome.toast}
    </>
  );
}
