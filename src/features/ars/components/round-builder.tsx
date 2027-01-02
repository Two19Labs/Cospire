import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { RowMenu } from "@/features/curriculum/components/row-menu";
import { Panel, PanelLink, ScrollPanel, SortableList, SummaryCard, SubmitButton, Toast } from "@/shared/ui";

import { moveFieldAction, reorderFieldsAction, updateRoundSettingsAction } from "../actions/builder-actions";
import { setRoundMockAction } from "../actions/round-mock-actions";
import { fieldPlaces, readyForStudents } from "../form-builder";
import type { FormField, FormSpec, RoundMode } from "../form-schema";
import { builderNotices } from "../list-params";
import { formatRoundDay } from "../round-input";
import { BuilderSaveForm } from "./admin-save-form";
import { Ids, RoundPanels, typeLabels } from "./round-panels";
import { RoundPreview } from "./round-preview";

// Browse and reorder the questions beside the student preview. Editing opens
// a URL-addressed layer, with plain forms for browsers without JavaScript.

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
function MockLinkCard({ courseId, link, roundId, panel }: { courseId: number; link: MockLink; roundId: number; panel: string | undefined }) {
  const linked = link.options.find((option) => option.id === link.linkedMockId) ?? null;

  return (
    <div className="stack" id="mock-test">
      <SummaryCard
        icon={<Icon name="clock" />}
        edit={{ panel: "mock-link", panelTitle: "Link a mock test" }}
        lines={[linked?.title ?? "No mock test linked"]}
        title="Mock test"
      />
      <Panel current={panel} name="mock-link" title="Link a mock test">
      <BuilderSaveForm action={setRoundMockAction} messages={mockToasts} className="stack-form rb-mock">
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
          {link.options.length === 0 ? (
            <span className="field__hint">
              No mock tests yet. <Link href="/admin/mocks/new">Build a mock test</Link>, then link it here.
            </span>
          ) : null}
        </label>
        <SubmitButton pendingLabel="Saving…">Save mock test</SubmitButton>
      </BuilderSaveForm>
      <p className="field__hint">
        Or <Link href={`/admin/mocks?panel=import-paper&round=${roundId}`}>import a paper for this round</Link>: the mock built from it links itself here.
      </p>
      </Panel>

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
    </div>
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
      <PanelLink className="button button--ghost button--compact" extra={{ field: field.key }} kind="work" name="edit-question" title="Edit question">
        Edit
      </PanelLink>
      <RowMenu label={`More actions for ${field.label}`}>
        {(["up", "down"] as const).map((direction) => (
          <BuilderSaveForm action={moveFieldAction} focusOnSuccess key={direction}>
            <fieldset disabled={direction === "up" ? first : last} style={{ display: "contents" }}>
              <Ids courseId={courseId} roundId={roundId} />
              <input name="fieldKey" type="hidden" value={field.key} />
              <input name="direction" type="hidden" value={direction} />
              <SubmitButton className="row-menu__item" compact pendingLabel="Moving…" variant="ghost">
                {direction === "up" ? "Move up" : "Move down"}
              </SubmitButton>
            </fieldset>
          </BuilderSaveForm>
        ))}
        <PanelLink className="row-menu__item button button--danger" extra={{ field: field.key }} kind="modal" name="remove-question" title="Remove this question?">
          Remove question
        </PanelLink>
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
          {mockLink ? <MockLinkCard courseId={courseId} link={mockLink} panel={panel} roundId={roundId} /> : null}
        </div>
      </RoleShell>
    );
  }

  const verdict = readyForStudents(spec);

  return (
    <RoleShell
      actions={
        <>
          <span className={`pill ${verdict.ready ? "moss" : "muted"}`}>
            {verdict.ready ? <Icon name="check" /> : null}
            {verdict.ready ? "Ready for students" : "Not finished"}
          </span>
          <Link className="button button--secondary" href={`/admin/ars/${courseId}/rounds/${roundId}?preview=student`} rel="noopener" target="_blank">
            Preview as student
          </Link>
        </>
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
          <SummaryCard
            icon={<Icon name="cal" />}
            edit={{ panel: "round-settings" }}
            lines={[
              opensAt ? "Opens " + formatRoundDay(opensAt) : "No opening date set",
              dueAt ? "Due " + formatRoundDay(dueAt) : "No deadline set",
              requiresReview ? "Mentor review required" : "Mentor review optional",
            ]}
            title="Round settings"
          />
          <Panel current={panel} name="round-settings" title="Round settings">
            <BuilderSaveForm action={updateRoundSettingsAction}>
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
            </BuilderSaveForm>
          </Panel>

          <ScrollPanel
            actions={
                <PanelLink className="button button--secondary admin-add-subject" name="add-page" title="Add a page">
                  <Icon name="plus" />
                  Add a page
                </PanelLink>
            }
            height="max(14rem, calc(100dvh - 360px))"
            label="Round questions"
          >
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
                      kind="work"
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

          </ScrollPanel>
        </div>

        <div className="rb__preview">
          <p className="k">Student preview</p>
          <ScrollPanel height="max(14rem, calc(100dvh - 280px))" label="Student preview">
            <RoundPreview dueAt={dueAt} name={roundName} spec={spec} />
          </ScrollPanel>
        </div>
      </div>

      <RoundPanels courseId={courseId} error={error} field={field} panel={panel} roundId={roundId} section={section} spec={spec} step={step} />
    </RoleShell>
  );
}
