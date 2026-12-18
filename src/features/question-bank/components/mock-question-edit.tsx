"use client";

import Link from "next/link";
import { useActionState, useEffect } from "react";

import { PanelClose, usePanelSaved } from "@/shared/ui";

import { initialQuestionEditorState, type QuestionEditorState } from "../question-form";
import type { QuestionForEditing } from "../queries/get-question";
import type { QuestionSection } from "../queries/list-sections";
import { useMockReturn } from "./mock-editor-actions";
import { QuestionEditor } from "./question-editor";

export function MockQuestionEdit({ action, cancelHref, orgId, question, sections, selected, topics }: {
  action: (state: QuestionEditorState, formData: FormData) => Promise<QuestionEditorState>;
  cancelHref?: string;
  orgId: number;
  question: QuestionForEditing;
  sections: QuestionSection[];
  selected: number;
  topics: string[];
}) {
  const [state, formAction] = useActionState(action, initialQuestionEditorState);
  const markClean = usePanelSaved();
  useMockReturn(state.notice, "viewer", selected);

  useEffect(() => () => markClean(), [markClean]);

  const cancel = cancelHref ? (
    <Link className="button button--secondary" href={cancelHref} onClick={() => markClean()}>
      Cancel
    </Link>
  ) : (
    <PanelClose>Cancel</PanelClose>
  );

  return (
    <>
      {state.notice ? <p role="status">Question saved.</p> : null}
      <QuestionEditor action={action} cancel={cancel} formAction={formAction} imageUrls={question.imageUrls} initialValues={question.values}
        orgId={orgId} parent={question.parent} questionId={question.id} sections={sections} state={state}
        topics={topics} type={question.type} />
    </>
  );
}
