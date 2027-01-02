import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { SubmitButton, Toast } from "@/shared/ui";

import { setQuestionArchivedAction } from "../actions/question-actions";
import {
  buildNewQuestionHref,
  buildQuestionHref,
  type QuestionBankBase,
  type QuestionNotice,
} from "../list-params";
import { questionFormId } from "../question-form";
import { formatQuestionId } from "../question-id";
import { questionTypeLabels, questionTypes, type QuestionType } from "../question-input";
import type { QuestionForEditing } from "../queries/get-question";
import type { QuestionSection } from "../queries/list-sections";
import { emptyQuestionValues, QuestionEditor } from "./question-editor";

// A new question, or an existing one opened for editing (v9 a-question). The
// same editor either way; an existing DI set also lists its sub-questions
// under it.

// What each outcome says, in v9's words. Success only: a refusal stays on the page.
const toasts: Record<QuestionNotice, string> = {
  archived: "Archived. Nothing is deleted.",
  restored: "Question restored to the bank.",
  saved: "Question saved",
};

// A sub-question is one of these; a DI set cannot hold another set, and an
// essay is marked by a person against its own prompt.
const subQuestionTypes: readonly QuestionType[] = ["mcq", "mcq_multi", "numerical"];

export function QuestionPage({
  archiveFailed = false,
  base,
  newType,
  parent,
  profile,
  question,
  sectionNav = null,
  sections,
  topics,
}: {
  archiveFailed?: boolean;
  base: QuestionBankBase;
  newType?: QuestionType;
  parent: QuestionForEditing["parent"];
  profile: Profile;
  question: QuestionForEditing | null;
  // The admin bank's section tabs, on a new question only.
  sectionNav?: React.ReactNode;
  sections: QuestionSection[];
  topics: string[];
}) {
  const type = question?.type ?? newType ?? "mcq";
  const title = question ? "Edit question" : "New question";

  return (
    <RoleShell
      actions={
        <>
          {question ? (
            <form action={setQuestionArchivedAction}>
              <input name="questionId" type="hidden" value={question.id} />
              <input name="archive" type="hidden" value={question.archived ? "0" : "1"} />
              <SubmitButton pendingLabel="Working…" variant="ghost">
                {question.archived ? "Restore" : "Archive"}
              </SubmitButton>
            </form>
          ) : null}
          {/* The editor's form sits below and names itself with `id`; one Save in the header posts it. */}
          <button className="button button--primary" form={questionFormId} type="submit">
            {question ? "Save changes" : "Save question"}
          </button>
        </>
      }
      back={
        parent
          ? { href: buildQuestionHref(base, parent.id), label: "DI set" }
          : { href: base, label: "Question bank" }
      }
      heading={question ? formatQuestionId(question.id) : "New question"}
      profile={profile}
      title={title}
    >
      <Toast messages={toasts} />
      {sectionNav}

      {archiveFailed ? (
        <p className="notice notice--error" role="alert">
          That change was refused. Nothing changed.
        </p>
      ) : null}
      {question?.archived ? (
        <p className="notice notice--warn">
          This question is archived. It stays in past attempts but is not offered
          for new mocks.
        </p>
      ) : null}

      <QuestionEditor
        imageUrls={question?.imageUrls ?? {}}
        initialValues={question?.values ?? emptyQuestionValues}
        orgId={profile.orgId}
        page={{
          formId: questionFormId,
          locked: question !== null,
          types: parent ? subQuestionTypes : questionTypes,
        }}
        parent={parent}
        questionId={question?.id ?? null}
        sections={sections}
        topics={topics}
        type={type}
      />

      {question && type === "di_stimulus" ? (
        <section className="card">
          <div className="sh">
            <h2 className="titled"><Icon name="question" />Sub-questions</h2>
            <p>These carry the marks. Each is answered against the passage above.</p>
          </div>
          {question.children.length === 0 ? (
            <p className="muted">None yet. Add the first below.</p>
          ) : (
            <div>
              {question.children.map((child) => (
                <Link className="row" href={buildQuestionHref(base, child.id)} key={child.id}>
                  <div className="grow">
                    <span className="t">{child.body.length > 110 ? `${child.body.slice(0, 107)}…` : child.body}</span>
                    <span className="s">
                      {questionTypeLabels[child.type]} · {child.marks} {Number(child.marks) === 1 ? "mark" : "marks"}
                      {child.archived ? " · archived" : ""}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
          <div className="toolbar">
            {(
              [
                ["mcq", "Add single correct"],
                ["mcq_multi", "Add multiple correct"],
                ["numerical", "Add typed answer (TITA)"],
              ] as const
            ).map(([childType, label]) => (
              <Link
                className="button button--secondary button--compact"
                href={buildNewQuestionHref(base, childType, question.id)}
                key={childType}
              >
                {label}
              </Link>
            ))}
          </div>
          <p className="field__hint">
            Archiving the set takes its sub-questions out of the bank too. Nothing is deleted.
          </p>
        </section>
      ) : null}
    </RoleShell>
  );
}
