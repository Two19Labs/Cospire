"use client";

import { useActionState } from "react";

import { initialQuestionEditorState, type QuestionEditorState } from "../question-form";
import type { QuestionForEditing } from "../queries/get-question";
import type { QuestionSection } from "../queries/list-sections";
import { useMockReturn } from "./mock-editor-actions";
import { QuestionEditor } from "./question-editor";

export function MockQuestionEdit({ action, orgId, question, sections, selected, topics }: {
  action: (state: QuestionEditorState, formData: FormData) => Promise<QuestionEditorState>;
  orgId: number;
  question: QuestionForEditing;
  sections: QuestionSection[];
  selected: number;
  topics: string[];
}) {
  const [state, formAction] = useActionState(action, initialQuestionEditorState);
  useMockReturn(state.notice, "viewer", selected);

  return (
    <>
      {state.notice ? <p role="status">Question saved.</p> : null}
      <QuestionEditor action={action} formAction={formAction} imageUrls={question.imageUrls} initialValues={question.values}
        orgId={orgId} parent={question.parent} questionId={question.id} sections={sections} state={state}
        topics={topics} type={question.type} />
    </>
  );
}
