import Link from "next/link";

import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { SubmitButton, Toast } from "@/shared/ui";

import { createSectionAction, deleteSectionAction, updateSectionAction } from "../actions/section-actions";
import { buildQuestionsHref, parseId, sectionErrors, sectionNotices, type SectionError, type SectionErrorState } from "../list-params";
import type { QuestionSection } from "../queries/list-sections";

// The page heading, shared with the loading skeleton.
export const sectionsHeading = "Question sections";

// The fixed list of sections the analytics group on. Plain forms throughout,
// so every change here works with scripting off.
export function SectionsScreen({
  error,
  profile,
  sections,
}: {
  error: SectionErrorState | null;
  profile: Profile;
  sections: QuestionSection[];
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
            <h2>Sections</h2>
            <p className="muted">Lower numbers come first.</p>
          </div>
          <span className="tag">
            {sections.length} {sections.length === 1 ? "section" : "sections"}
          </span>
        </div>

        {sections.length === 0 ? (
          <p className="panel-empty">No sections yet. Add the first below.</p>
        ) : (
          <div className="edit-rows">
            {sections.map((section) => (
              <div className="edit-row" key={section.id}>
                <form action={updateSectionAction} className="row-form">
                  <input name="sectionId" type="hidden" value={section.id} />
                  <label className="field field--inline" htmlFor={`section-name-${section.id}`}>
                    <span className="field__label">Name</span>
                    <input
                      className="input"
                      defaultValue={section.name}
                      id={`section-name-${section.id}`}
                      maxLength={60}
                      name="name"
                      required
                    />
                  </label>
                  <label className="field" htmlFor={`section-order-${section.id}`}>
                    <span className="field__label">Order</span>
                    <input
                      className="input input--compact"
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
                <span className="tag">
                  {section.questionCount} {section.questionCount === 1 ? "question" : "questions"}
                </span>
                {section.questionCount === 0 ? (
                  <form action={deleteSectionAction}>
                    <input name="sectionId" type="hidden" value={section.id} />
                    <SubmitButton compact pendingLabel="Removing…" variant="danger">
                      Remove
                    </SubmitButton>
                  </form>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="panel panel--narrow">
        <div className="panel__header">
          <h2>Add a section</h2>
        </div>
        <form action={createSectionAction} className="stack-form">
          <label className="field" htmlFor="new-section-name">
            <span className="field__label">Name</span>
            <input className="input" id="new-section-name" maxLength={60} name="name" placeholder="QA" required />
          </label>
          <label className="field" htmlFor="new-section-order">
            <span className="field__label">Order (optional)</span>
            <input className="input" id="new-section-order" inputMode="numeric" name="sortOrder" placeholder="0" />
          </label>
          <div className="form-actions">
            <SubmitButton pendingLabel="Adding…">Add section</SubmitButton>
          </div>
        </form>
      </section>
    </RoleShell>
  );
}
