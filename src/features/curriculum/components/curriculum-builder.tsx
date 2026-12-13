import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { addMocksSectionAction, detachModuleAction } from "@/features/modules/actions/attachment-actions";
import { isMocksSection, type AttachedModule } from "@/features/modules/attachments";
import { buildModuleHref } from "@/features/modules/modules";
import { PanelLink, SortableList, SubmitButton, type SortableItem } from "@/shared/ui";

import { moveSectionAction, removeItemAction, removeSectionAction } from "../actions/curriculum-builder";
import { reorderSectionItemsAction, reorderSectionModulesAction } from "../actions/reorder";
import { itemTypeLabels } from "../curriculum";
import type { CurriculumItem, CurriculumSection } from "../queries/get-curriculum";
import type { PickerPage } from "../queries/list-picker";
import { ItemTypeIcon } from "./item-type-icon";
import { RowMenu } from "./row-menu";

// The curriculum pane of the admin course page, drawn as prototype v9's
// `a-course`: a card per subject holding its modules (drag to reorder), a Full
// mocks card, and an "Add a subject" button. Everything that adds something
// opens a panel (see `curriculum-panels.tsx`); everything else is a plain form
// posting a Server Action, so it works with JavaScript disabled.

export function Hidden({ fields }: { fields: Record<string, string | number> }) {
  return (
    <>
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} name={name} type="hidden" value={value} />
      ))}
    </>
  );
}

// Up / Down buttons, for lists that have no drag handle yet (a module's items).
export function MoveButtons({
  action,
  fields,
  first,
  last,
}: {
  action: (formData: FormData) => Promise<void>;
  fields: Record<string, string | number>;
  first: boolean;
  last: boolean;
}) {
  return (
    <>
      {first ? null : (
        <form action={action}>
          <Hidden fields={{ ...fields, direction: "up" }} />
          <SubmitButton compact pendingLabel="Moving…" variant="secondary">
            Up
          </SubmitButton>
        </form>
      )}
      {last ? null : (
        <form action={action}>
          <Hidden fields={{ ...fields, direction: "down" }} />
          <SubmitButton compact pendingLabel="Moving…" variant="secondary">
            Down
          </SubmitButton>
        </form>
      )}
    </>
  );
}

export function RefSelect({ label, page }: { label: string; page: PickerPage }) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <select className="input" name="refId" required>
        {page.options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

function removeItemForm(courseId: number, item: CurriculumItem, label: string) {
  return (
    <form action={removeItemAction}>
      <Hidden fields={{ courseId, itemId: item.id }} />
      <SubmitButton className="row-menu__item" compact pendingLabel="Removing…" variant="danger">
        {label}
      </SubmitButton>
    </form>
  );
}

function moduleRows(courseId: number, sectionId: number, modules: AttachedModule[]): SortableItem[] {
  return modules.map((module) => ({
    id: module.moduleId,
    label: module.title,
    node: (
      <>
        <div className="grow">
          <span className="t">{module.title}</span>
          <span className="s">
            Module · {plural(module.itemCount, "item")} · used in {plural(module.courseCount, "course")}
          </span>
        </div>
        <Link className="button button--ghost button--compact" href={buildModuleHref(module.moduleId)}>
          Edit
        </Link>
        <RowMenu label={`More actions for ${module.title}`}>
          <form action={detachModuleAction}>
            <Hidden fields={{ courseId, moduleId: module.moduleId, sectionId }} />
            <SubmitButton className="row-menu__item" compact pendingLabel="Detaching…" variant="danger">
              Detach from subject
            </SubmitButton>
          </form>
        </RowMenu>
      </>
    ),
  }));
}

// Tests, videos, documents and readings placed directly in a subject.
function itemRows(courseId: number, items: CurriculumItem[]): SortableItem[] {
  return items.map((item) => ({
    id: item.id,
    label: item.title,
    node: (
      <>
        <ItemTypeIcon type={item.type} />
        <div className="grow">
          <span className="t">{item.title}</span>
          <span className="s">{itemTypeLabels[item.type]}</span>
        </div>
        <RowMenu label={`More actions for ${item.title}`}>{removeItemForm(courseId, item, "Remove from subject")}</RowMenu>
      </>
    ),
  }));
}

function mockRows(courseId: number, items: CurriculumItem[]): SortableItem[] {
  return items.map((item) => ({
    id: item.id,
    label: item.title,
    node: (
      <>
        <ItemTypeIcon type="test" />
        <span className="t grow">{item.title}</span>
        <span className={`pill ${item.status === "published" ? "moss" : "muted"}`}>
          {item.status === "published" ? "Published" : "Draft"}
        </span>
        <RowMenu label={`More actions for ${item.title}`}>{removeItemForm(courseId, item, "Remove from full mocks")}</RowMenu>
      </>
    ),
  }));
}

interface CurriculumBuilderProps {
  attached: Map<number, AttachedModule[]>;
  courseId: number;
  sections: CurriculumSection[];
}

export function CurriculumBuilder({ attached, courseId, sections }: CurriculumBuilderProps) {
  const subjects = sections.filter((section) => !isMocksSection(section));
  const mocks = sections.find(isMocksSection) ?? null;

  return (
    <div className="stack">
      {subjects.length === 0 ? (
        <section className="card">
          <p className="panel-empty">No subjects yet. Add the first one below.</p>
        </section>
      ) : null}

      {subjects.map((section, index) => {
        const modules = attached.get(section.id) ?? [];
        return (
          <section aria-label={section.title} className="card" key={section.id}>
            <div className="card__head">
              <h3>{section.title}</h3>
              <div className="card__head-actions">
                <PanelLink
                  className="button button--ghost button--compact"
                  extra={{ section: section.id }}
                  name="attach-module"
                  title="Attach a module"
                >
                  <Icon name="plus" />
                  Attach module
                </PanelLink>
                <RowMenu label={`More actions for ${section.title}`}>
                  {index === 0 ? null : (
                    <form action={moveSectionAction}>
                      <Hidden fields={{ courseId, direction: "up", sectionId: section.id }} />
                      <SubmitButton className="row-menu__item" compact pendingLabel="Moving…" variant="ghost">
                        Move subject up
                      </SubmitButton>
                    </form>
                  )}
                  {index === subjects.length - 1 ? null : (
                    <form action={moveSectionAction}>
                      <Hidden fields={{ courseId, direction: "down", sectionId: section.id }} />
                      <SubmitButton className="row-menu__item" compact pendingLabel="Moving…" variant="ghost">
                        Move subject down
                      </SubmitButton>
                    </form>
                  )}
                  <form action={removeSectionAction}>
                    <Hidden fields={{ courseId, sectionId: section.id }} />
                    <SubmitButton className="row-menu__item" compact pendingLabel="Removing…" variant="danger">
                      Remove subject
                    </SubmitButton>
                  </form>
                </RowMenu>
              </div>
            </div>

            {modules.length > 0 ? (
              <SortableList
                action={reorderSectionModulesAction.bind(null, courseId, section.id)}
                items={moduleRows(courseId, section.id, modules)}
                label={`Modules in ${section.title}`}
              />
            ) : null}
            {section.items.length > 0 ? (
              <SortableList
                action={reorderSectionItemsAction.bind(null, courseId, section.id)}
                items={itemRows(courseId, section.items)}
                label={`Items in ${section.title}`}
              />
            ) : null}
            {modules.length === 0 && section.items.length === 0 ? (
              <p className="panel-empty">Nothing in this subject yet. Attach a module.</p>
            ) : null}
          </section>
        );
      })}

      <section aria-label="Full mocks" className="card">
        <div className="card__head">
          <h3>Full mocks</h3>
          {mocks ? (
            <div className="card__head-actions">
              <PanelLink className="button button--ghost button--compact" name="add-test" title="Add a test">
                <Icon name="plus" />
                Add test
              </PanelLink>
              <RowMenu label="More actions for Full mocks">
                <form action={removeSectionAction}>
                  <Hidden fields={{ courseId, sectionId: mocks.id }} />
                  <SubmitButton className="row-menu__item" compact pendingLabel="Removing…" variant="danger">
                    Remove full mocks
                  </SubmitButton>
                </form>
              </RowMenu>
            </div>
          ) : (
            <form action={addMocksSectionAction}>
              <Hidden fields={{ courseId }} />
              <SubmitButton compact pendingLabel="Adding…" variant="ghost">
                <Icon name="plus" />
                Add full mocks
              </SubmitButton>
            </form>
          )}
        </div>
        {mocks === null ? (
          <p className="panel-empty">Full-length mocks sit apart from the subjects: one section per course, tests only.</p>
        ) : mocks.items.length === 0 ? (
          <p className="panel-empty">No full mocks yet.</p>
        ) : (
          <SortableList
            action={reorderSectionItemsAction.bind(null, courseId, mocks.id)}
            items={mockRows(courseId, mocks.items)}
            label="Full mocks"
          />
        )}
      </section>

      <PanelLink
        className="button button--secondary admin-add-subject"
        name="add-subject"
        title="Add a subject"
      >
        <Icon name="plus" />
        Add a subject
      </PanelLink>
    </div>
  );
}
