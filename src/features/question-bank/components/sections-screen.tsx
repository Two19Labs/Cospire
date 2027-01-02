import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { sectionName as displayName } from "@/features/test-engine/paper";
import { SubmitButton, Toast } from "@/shared/ui";

import { createSectionAction, deleteSectionAction, updateSectionAction } from "../actions/section-actions";
import { buildQuestionsHref, parseId, sectionErrors, sectionNotices, type SectionError, type SectionErrorState } from "../list-params";
import type { QuestionSection } from "../queries/list-sections";
import type { BankTopic } from "../topic-names";
import { SectionTopics } from "./section-topics";
import styles from "./sections-screen.module.css";

// The page heading, shared with the loading skeleton.
export const sectionsHeading = "Question sections";

// The fixed list of sections the analytics group on, each opening to its
// topics. Saving, adding, removing and renaming are plain forms and work with
// scripting off; merging asks first, so it needs it.
export function SectionsScreen({
  error,
  open,
  profile,
  sections,
  topics,
}: {
  error: SectionErrorState | null;
  // The section left open by the last change.
  open: number | null;
  profile: Profile;
  sections: QuestionSection[];
  topics: BankTopic[];
}) {
  const inUseSectionId = error?.startsWith("in-use:") ? parseId(error.slice("in-use:".length)) : null;
  return (
    <RoleShell
      back={{ href: "/admin/questions", label: "Question bank" }}
      description="Keep question categories consistent across assessments. Every question belongs to one of these, and the score breakdown a student sees is by section."
      heading={sectionsHeading}
      profile={profile}
      title="Question sections"
    >
      <Toast messages={sectionNotices} />
      {error ? (
        <p className="notice notice--error" role="alert">
          {sectionErrors[error.startsWith("in-use:") ? "in-use" : (error as SectionError)]}
          {inUseSectionId !== null ? (
            <>
              {" "}
              <Link href={buildQuestionsHref("/admin/questions", { sectionId: inUseSectionId })}>
                Open the questions in this section
              </Link>
              .
            </>
          ) : null}
        </p>
      ) : null}

      <section className="panel">
        <div className="panel__header">
          <div>
            <h2 className="titled"><Icon name="layers" />Sections</h2>
            <p className="muted">Lower numbers come first. Open one to see its topics. Counts include archived questions and each question in a set.</p>
          </div>
          <span className="tag">
            {sections.length} {sections.length === 1 ? "section" : "sections"}
          </span>
        </div>

        {sections.length === 0 ? (
          <p className="panel-empty">No sections yet. Add the first below.</p>
        ) : (
          <div className={styles.list}>
            {sections.map((section) => {
              const own = topics.filter((entry) => entry.sectionId === section.id);
              return (
                <details className={styles.section} key={section.id} open={section.id === open}>
                  <summary>
                    <strong>{displayName(section.name)}</strong>
                    <span className="muted">
                      {section.questionCount} {section.questionCount === 1 ? "question" : "questions"} · {own.length}{" "}
                      {own.length === 1 ? "topic" : "topics"}
                    </span>
                  </summary>
                  <div className={styles.body}>
                    <form action={updateSectionAction} className="row-form">
                      <input name="sectionId" type="hidden" value={section.id} />
                      <label className="field field--inline" htmlFor={`section-name-${section.id}`}>
                        <span className="field__label">Name</span>
                        <input
                          className="input"
                          defaultValue={section.name}
                          id={`section-name-${section.id}`}
                          key={section.name}
                          maxLength={60}
                          name="name"
                          required
                        />
                      </label>
                      <label className="field field--inline" htmlFor={`section-order-${section.id}`}>
                        <span className="field__label">Order</span>
                        <input
                          className="input"
                          defaultValue={section.sortOrder}
                          id={`section-order-${section.id}`}
                          inputMode="numeric"
                          name="sortOrder"
                        />
                      </label>
                      <SubmitButton compact pendingLabel="Saving…" variant="secondary">
                        Save
                      </SubmitButton>
                    </form>
                    <SectionTopics
                      // Fresh after a change or a refusal, so no dialog or tick is left behind.
                      key={`${error}|${own.map((entry) => `${entry.topic}:${entry.questions}`).join("|")}`}
                      others={sections
                        .filter((entry) => entry.id !== section.id)
                        .map(({ id, name, questionCount }) => ({ id, name, questionCount }))}
                      section={{ id: section.id, name: section.name, questionCount: section.questionCount }}
                      topics={own}
                    />
                    {section.questionCount === 0 ? (
                      <form action={deleteSectionAction}>
                        <input name="sectionId" type="hidden" value={section.id} />
                        <SubmitButton compact pendingLabel="Removing…" variant="danger">
                          Remove section
                        </SubmitButton>
                      </form>
                    ) : null}
                  </div>
                </details>
              );
            })}
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel__header">
          <h2 className="titled"><Icon name="plus" />Add a section</h2>
        </div>
        <form action={createSectionAction} className={styles.add}>
          <label className="field" htmlFor="new-section-name">
            <span className="field__label">Name</span>
            <input className="input" id="new-section-name" maxLength={60} name="name" placeholder="Quantitative Aptitude" required />
          </label>
          <label className="field" htmlFor="new-section-order">
            <span className="field__label">Order (optional)</span>
            <input className="input" id="new-section-order" inputMode="numeric" name="sortOrder" placeholder="0" />
          </label>
          <SubmitButton pendingLabel="Adding…">Add section</SubmitButton>
        </form>
      </section>
    </RoleShell>
  );
}
