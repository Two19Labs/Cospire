import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { RowMenu } from "@/features/curriculum/components/row-menu";
import { PanelLink, SortableList, SubmitButton, Toast } from "@/shared/ui";

import { moveFieldAction, removeFieldAction, reorderFieldsAction, updateRoundSettingsAction } from "../actions/builder-actions";
import { setRoundMockAction } from "../actions/round-mock-actions";
import { fieldPlaces, readyForStudents } from "../form-builder";
import type { FormField, FormSpec, RoundMode } from "../form-schema";
import { builderNotices } from "../list-params";
import { formatRoundDay } from "../round-input";
import { Ids, RoundPanels, typeLabels } from "./round-panels";
import { RoundPreview } from "./round-preview";

// The round builder (v9 a-round): the round's settings and its questions on the
// left, the student's view of it on the right. An admin composes the form a
// student will answer without a developer; Annexure A promises admins can add
// round types over time. Adding a page, a section or a question opens a drawer
// (`round-panels.tsx`); every edit is a plain form posting a Server Action, so
// the builder works with JavaScript disabled. Questions are reordered by
// dragging their handle (`reorderFieldsAction`); Move up / Move down stay in the
// row's menu for a browser without JavaScript. A refused edit opens its drawer
// again with the reason inside.

export interface MockLink {
  // Students on this process who cannot open the linked mock yet. Null when no
  // mock is linked.
  accessGap: { onProcess: number; withoutMock: number } | null;
  linkedMockId: number | null;
  options: { id: number; title: string }[];
  // An imported aptitude round still carrying its placeholder.
  pendingTest: boolean;
}

const mockToasts: Record<string, string> = {
  "mock-linked": "Mock test linked.",
  "mock-unlinked": "Mock test unlinked.",
};

// An aptitude round is sat as a mock test. The link is stored in the round's
// config; the student then sees the test on their process page. Access to the
// mock itself is a separate grant, so the card says who still lacks it.
function MockLinkCard({ courseId, link, roundId }: { courseId: number; link: MockLink; roundId: number }) {
  const linked = link.options.find((option) => option.id === link.linkedMockId) ?? null;

  return (
    <section className="card" id="mock-test">
      <div className="card__head">
        <h3>Mock test</h3>
        {link.linkedMockId !== null ? <span className="pill moss">Linked</span> : link.pendingTest ? <span className="pill muted">Test not linked</span> : null}
      </div>
      <p className="field__hint">Link a mock when this round is a timed test. Students then take it from their process page.</p>

      <form action={setRoundMockAction} className="stack-form rb-mock">
        <Ids courseId={courseId} roundId={roundId} />
        <label className="field" htmlFor="round-mock">
          <span className="field__label">Mock test</span>
          <select className="input" defaultValue={link.linkedMockId ?? ""} id="round-mock" name="mockId">
            <option value="">No mock test</option>
            {link.options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.title}
              </option>
            ))}
          </select>
          {link.options.length === 0 ? <span className="field__hint">No mock tests yet. Build one under Mock tests first.</span> : null}
        </label>
        <SubmitButton pendingLabel="Saving…">Save mock test</SubmitButton>
      </form>
      <p className="field__hint">
        Or <Link href={`/admin/mocks/import-paper?round=${roundId}`}>import a paper for this round</Link>: the mock built from it links itself here.
      </p>

      {link.linkedMockId !== null ? (
        <p className="callout">
          Students also need access to the mock itself: Mock tests →{" "}
          <Link href={`/admin/mocks/${link.linkedMockId}#students`}>{linked?.title ?? "the mock"}</Link> → Students.
          {link.accessGap
            ? link.accessGap.withoutMock === 0
              ? ` All ${link.accessGap.onProcess} student${link.accessGap.onProcess === 1 ? "" : "s"} on this process can open it.`
              : ` ${link.accessGap.withoutMock} of ${link.accessGap.onProcess} student${link.accessGap.onProcess === 1 ? "" : "s"} on this process cannot open it yet.`
            : null}
        </p>
      ) : null}
    </section>
  );
}

// v9 row sub line: "Long answer · 500 words · required".
function fieldDetail(field: FormField): string {
  return [
    typeLabels[field.type] ?? field.type,
    field.accept?.length ? field.accept.map((extension) => extension.toUpperCase()).join(", ") : null,
    field.options?.length ? `${field.options.length} options` : null,
    field.wordLimit ? `${field.wordLimit} words` : null,
    field.required ? "required" : "optional",
  ]
    .filter(Boolean)
    .join(" · ");
}

// A question's row, after the drag handle: v9's title and detail line, its Edit
// button, and the menu for what v9's row has no button for.
function FieldRow({
  courseId,
  field,
  first,
  last,
  roundId,
}: {
  courseId: number;
  field: FormField;
  first: boolean;
  last: boolean;
  roundId: number;
}) {
  return (
    <>
      <div className="grow">
        <span className="t">{field.label}</span>
        <span className="s">{fieldDetail(field)}</span>
      </div>
      <PanelLink className="button button--ghost button--compact" extra={{ field: field.key }} name="edit-question" title="Edit question">
        Edit
      </PanelLink>
      <RowMenu label={`More actions for ${field.label}`}>
        {(["up", "down"] as const).map((direction) =>
          (direction === "up" ? first : last) ? null : (
            <form action={moveFieldAction} key={direction}>
              <Ids courseId={courseId} roundId={roundId} />
              <input name="fieldKey" type="hidden" value={field.key} />
              <input name="direction" type="hidden" value={direction} />
              <SubmitButton className="row-menu__item" compact pendingLabel="Moving…" variant="ghost">
                {direction === "up" ? "Move up" : "Move down"}
              </SubmitButton>
            </form>
          ),
        )}
        <form action={removeFieldAction}>
          <Ids courseId={courseId} roundId={roundId} />
          <input name="fieldKey" type="hidden" value={field.key} />
          <SubmitButton className="row-menu__item" compact pendingLabel="Removing…" variant="danger">
            Remove question
          </SubmitButton>
        </form>
      </RowMenu>
    </>
  );
}

// One section's questions, draggable. Each row's id is its place among the
// section's keys (`fieldPlaces`), which a drag does not change.
function QuestionList({
  courseId,
  fields,
  label,
  roundId,
  sectionIndex,
  stepKey,
}: {
  courseId: number;
  fields: FormField[];
  label: string;
  roundId: number;
  sectionIndex: number;
  stepKey: string;
}) {
  const keys = fields.map((field) => field.key);
  const places = fieldPlaces(keys);

  return (
    <SortableList
      action={reorderFieldsAction.bind(null, courseId, roundId, stepKey, sectionIndex, keys)}
      items={fields.map((field, index) => ({
        id: places.indexOf(field.key) + 1,
        label: field.label,
        node: <FieldRow courseId={courseId} field={field} first={index === 0} last={index === fields.length - 1} roundId={roundId} />,
      }))}
      label={label}
    />
  );
}

export function RoundBuilder({
  courseId,
  courseTitle,
  dueAt,
  error,
  field,
  mode,
  mockLink = null,
  opensAt,
  panel,
  position,
  profile,
  requiresReview,
  roundId,
  roundName,
  section,
  spec,
  step,
}: {
  courseId: number;
  courseTitle: string;
  dueAt: string | null;
  error: string | null;
  // `?field=`, the question an "Edit" drawer was opened for.
  field: string | undefined;
  // The off-platform round's link to a mock test. Null for every other mode.
  mockLink?: MockLink | null;
  mode: RoundMode;
  opensAt: string | null;
  // `?panel=`, and the `?step=` and `?section=` an "Add a question" or "Page
  // settings" drawer was opened for.
  panel: string | undefined;
  // The round's place in its process, from 1; null if it could not be found.
  position: number | null;
  profile: Profile;
  requiresReview: boolean;
  roundId: number;
  roundName: string;
  section: string | undefined;
  spec: FormSpec;
  step: string | undefined;
}) {
  const back = { href: `/admin/ars/${courseId}`, label: courseTitle };
  // With a drawer open, a refused edit's sentence shows inside it instead.
  const errorBanner = error && panel === undefined ? <p className="notice notice--error" role="alert">{error}</p> : null;

  if (mode === "offline") {
    return (
      <RoleShell
        back={back}
        description="Off-platform round. The mentor records the outcome, or students sit a linked mock test."
        profile={profile}
        title={roundName}
      >
        <Toast messages={mockToasts} />
        {errorBanner}
        <div className="stack">
          <section className="card">
            <div className="card__head">
              <h3>This round happens off the platform</h3>
              <span className="pill muted">Off-platform</span>
            </div>
            <p className="field__hint">
              Interviews and group discussions are arranged elsewhere. The student sees the round and its dates; the
              mentor records the outcome afterwards. There is no form to build.
            </p>
          </section>
          {mockLink ? <MockLinkCard courseId={courseId} link={mockLink} roundId={roundId} /> : null}
        </div>
      </RoleShell>
    );
  }

  const verdict = readyForStudents(spec);

  return (
    <RoleShell
      actions={
        <span className={`pill ${verdict.ready ? "moss" : "muted"}`}>
          {verdict.ready ? <Icon name="check" /> : null}
          {verdict.ready ? "Ready for students" : "Not finished"}
        </span>
      }
      back={back}
      description={`${position ? `Round ${position} · ` : ""}form on the left, student view on the right`}
      profile={profile}
      title={roundName}
    >
      <Toast messages={builderNotices} />
      {errorBanner}

      <div className="g2 rb">
        <div className="stack">
          <section aria-label="Round settings" className="card">
            <form action={updateRoundSettingsAction}>
              <Ids courseId={courseId} roundId={roundId} />
              <div className="field-row">
                <label className="field">
                  <span className="field__label">Opens</span>
                  <input className="input" defaultValue={formatRoundDay(opensAt) ?? ""} name="opensAt" type="date" />
                </label>
                <label className="field">
                  <span className="field__label">Due</span>
                  <input className="input" defaultValue={formatRoundDay(dueAt) ?? ""} name="dueAt" type="date" />
                </label>
              </div>
              <label className="mock-toggle rb-review">
                <input defaultChecked={requiresReview} name="requiresReview" type="checkbox" />A mentor reviews this round
              </label>
              <SubmitButton className="rb-save" compact pendingLabel="Saving…" variant="secondary">
                Save
              </SubmitButton>
            </form>
          </section>

          {spec.steps.map((page, pageIndex) => (
            <section aria-label={page.title} className="card" key={page.key}>
              <div className="card__head">
                <p className="k">{spec.steps.length === 1 ? "Questions" : `${pageIndex + 1}. ${page.title}`}</p>
                <PanelLink className="button button--ghost button--compact" extra={{ step: page.key }} name="page-settings" title="Page settings">
                  Page settings
                </PanelLink>
              </div>
              {pageIndex === 0 && !verdict.ready ? <p className="field__hint">{verdict.reason}</p> : null}

              {page.sections.map((entry, sectionIndex) => (
                <div className="rb-section" key={`${page.key}-${sectionIndex}`}>
                  {page.sections.length > 1 || entry.title ? <p className="k">{entry.title ?? "Questions"}</p> : null}
                  {entry.fields.length === 0 ? (
                    <p className="panel-empty">No question here yet.</p>
                  ) : (
                    <QuestionList
                      courseId={courseId}
                      fields={entry.fields}
                      label={`Questions in ${entry.title ?? page.title}`}
                      roundId={roundId}
                      sectionIndex={sectionIndex}
                      stepKey={page.key}
                    />
                  )}
                  <PanelLink
                    className="button button--secondary button--compact rb-add"
                    extra={{ section: sectionIndex, step: page.key }}
                    name="add-question"
                    title="Add a question"
                  >
                    <Icon name="plus" />
                    Add a question
                  </PanelLink>
                </div>
              ))}
            </section>
          ))}

          <PanelLink className="button button--secondary admin-add-subject" name="add-page" title="Add a page">
            <Icon name="plus" />
            Add a page
          </PanelLink>
        </div>

        <div className="rb__preview">
          <p className="k">Student preview</p>
          <RoundPreview dueAt={dueAt} name={roundName} spec={spec} />
        </div>
      </div>

      <RoundPanels courseId={courseId} error={error} field={field} panel={panel} roundId={roundId} section={section} spec={spec} step={step} />
    </RoleShell>
  );
}
