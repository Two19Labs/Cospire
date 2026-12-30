import { ScrollPanel } from "@/shared/ui/scroll-panel";
import { ContentSaveForm, ContentSaveGroup, GroupedContentSaveForm } from "./content-save-form";
import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { addMocksSectionAction, detachModuleAction } from "@/features/modules/actions/attachment-actions";
import { isMocksSection, type AttachedModule } from "@/features/modules/attachments";
import { buildModuleHref } from "@/features/modules/modules";
import { moduleItemRows } from "@/features/modules/components/module-items";
import { renameModuleAction } from "@/features/modules/actions/module-actions";
import { reorderModuleItemsAction } from "@/features/modules/actions/reorder";
import { moduleMessages, moduleTitleMaxLength, otherCoursesNote } from "@/features/modules/modules";
import { Modal, PanelClose, PanelLink, SortableList, SubmitButton, type SortableItem } from "@/shared/ui";

import { moveSectionAction, removeItemAction, removeSectionAction, renameSectionAction } from "../actions/curriculum-builder";
import { reorderSectionItemsAction, reorderSectionModulesAction } from "../actions/reorder";
import { curriculumMessages, itemTypeLabels } from "../curriculum";
import type { CurriculumItem, CurriculumSection } from "../queries/get-curriculum";
import type { PickerPage } from "../queries/list-picker";
import { ItemTypeIcon } from "./item-type-icon";
import { ModuleDisclosure, SubjectHead } from "./rename";
import { RowMenu } from "./row-menu";

// The curriculum pane of the admin course page, drawn as prototype v9's
// `a-course`: a card per subject holding its modules (drag to reorder), a Full
// mocks card, and an "Add a subject" button. Everything that adds something
// opens a panel (see `curriculum-panels.tsx`). Removals open a confirmation.

export function Hidden({ fields }: { fields: Record<string, string | number> }) {
  return (
    <>
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} name={name} type="hidden" value={value} />
      ))}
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

function RemoveItemLink({ itemId, label }: { itemId: number; label: string }) {
  return (
    <PanelLink
      className="button button--danger button--compact row-menu__item"
      extra={{ item: itemId }}
      kind="modal"
      name="remove-item"
      title="Remove item"
    >
      {label}
    </PanelLink>
  );
}

// A module opens where it is, showing what is inside it.
function moduleRows(sectionId: number, modules: AttachedModule[]): SortableItem[] {
  return modules.map((module) => {
    const shared = otherCoursesNote(module.courseCount);
    return {
      id: module.moduleId,
      label: module.title,
      node: (
        <ModuleDisclosure
          action={
            <PanelLink
              className="button button--ghost button--compact"
              extra={{ module: module.moduleId }}
              kind="work"
              name="module-add"
              title="Add an item"
            >
              <Icon name="plus" />
              Add item
              <span className="visually-hidden"> to {module.title}</span>
            </PanelLink>
          }
          menu={
            <>
              <Link className="button button--ghost button--compact row-menu__item" href={buildModuleHref(module.moduleId)} prefetch>
                Open module page
              </Link>
              <PanelLink
                className="button button--danger button--compact row-menu__item"
                extra={{ module: module.moduleId, section: sectionId }}
                kind="modal"
                name="detach-module"
                title="Detach module"
              >
                Detach from subject
              </PanelLink>
            </>
          }
          rename={{
            action: renameModuleAction,
            errors: { "title-invalid": moduleMessages["title-invalid"].text, "rename-failed": moduleMessages["rename-failed"].text },
            fields: { moduleId: module.moduleId },
            label: "Module title",
            maxLength: moduleTitleMaxLength,
            name: module.title,
            note: shared,
          }}
          subtitle={`Module · ${plural(module.items.length, "item")} · used in ${plural(module.courseCount, "course")}`}
        >
          {shared ? <p className="callout">{shared}</p> : null}
          {module.items.length === 0 ? (
            <p className="panel-empty">No items yet.</p>
          ) : (
            <SortableList
              action={reorderModuleItemsAction.bind(null, module.moduleId)}
              items={moduleItemRows(module.items, {
                edit: "module-edit-reading",
                extra: { module: module.moduleId },
                remove: "module-remove-item",
              })}
              label={`Items in ${module.title}`}
            />
          )}
        </ModuleDisclosure>
      ),
    };
  });
}

// Tests, videos, documents and readings placed directly in a subject.
function itemRows(items: CurriculumItem[]): SortableItem[] {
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
        <RowMenu label={`More actions for ${item.title}`}><RemoveItemLink itemId={item.id} label="Remove from subject" /></RowMenu>
      </>
    ),
  }));
}

function mockRows(items: CurriculumItem[]): SortableItem[] {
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
        <RowMenu label={`More actions for ${item.title}`}><RemoveItemLink itemId={item.id} label="Remove from full mocks" /></RowMenu>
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
  const rowCount = sections.reduce((total, section) => total + 1 + section.items.length + (attached.get(section.id)?.length ?? 0), 0);

  return (
    <ContentSaveGroup action={moveSectionAction} messages={curriculumMessages}>
      <ScrollPanel height={rowCount > 15 ? "max(12rem, calc(100dvh - 260px))" : "auto"} label="Curriculum">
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
                <SubjectHead
                  action={
                    <PanelLink
                      className="button button--ghost button--compact"
                      extra={{ section: section.id }}
                      name="attach-module"
                      title="Attach a module"
                    >
                      <Icon name="plus" />
                      Attach module
                    </PanelLink>
                  }
                  menu={
                    <>
                      {index === 0 ? null : (
                        <GroupedContentSaveForm>
                          <Hidden fields={{ courseId, direction: "up", sectionId: section.id }} />
                          <SubmitButton className="row-menu__item" compact pendingLabel="Moving…" variant="ghost">
                            Move subject up
                          </SubmitButton>
                        </GroupedContentSaveForm>
                      )}
                      {index === subjects.length - 1 ? null : (
                        <GroupedContentSaveForm>
                          <Hidden fields={{ courseId, direction: "down", sectionId: section.id }} />
                          <SubmitButton className="row-menu__item" compact pendingLabel="Moving…" variant="ghost">
                            Move subject down
                          </SubmitButton>
                        </GroupedContentSaveForm>
                      )}
                      <PanelLink
                        className="button button--danger button--compact row-menu__item"
                        extra={{ section: section.id }}
                        kind="modal"
                        name="remove-section"
                        title="Remove section"
                      >
                        Remove subject
                      </PanelLink>
                    </>
                  }
                  rename={{
                    action: renameSectionAction,
                    errors: { "section-failed": curriculumMessages["section-failed"].text },
                    fields: { courseId, sectionId: section.id },
                    label: "Subject title",
                    maxLength: 200,
                    name: section.title,
                  }}
                />

                {modules.length > 0 ? (
                  <SortableList
                    action={reorderSectionModulesAction.bind(null, courseId, section.id)}
                    items={moduleRows(section.id, modules)}
                    label={`Modules in ${section.title}`}
                  />
                ) : null}
                {section.items.length > 0 ? (
                  <SortableList
                    action={reorderSectionItemsAction.bind(null, courseId, section.id)}
                    items={itemRows(section.items)}
                    label={`Items in ${section.title}`}
                  />
                ) : null}
                {modules.length === 0 && section.items.length === 0 ? (
                  <p className="panel-empty">Nothing in this subject yet. Attach a module.</p>
                ) : null}
              </section>
            );
          })}

          <ContentSaveGroup action={addMocksSectionAction} messages={curriculumMessages}>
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
                      <PanelLink
                        className="button button--danger button--compact row-menu__item"
                        extra={{ section: mocks.id }}
                        kind="modal"
                        name="remove-section"
                        title="Remove section"
                      >
                        Remove full mocks
                      </PanelLink>
                    </RowMenu>
                  </div>
                ) : (
                  <div className="card__head-actions">
                    <GroupedContentSaveForm>
                      <Hidden fields={{ courseId }} />
                      <SubmitButton compact pendingLabel="Adding…" variant="ghost">
                        <Icon name="plus" />
                        Add full mocks
                      </SubmitButton>
                    </GroupedContentSaveForm>
                    {/* Keep Add full mocks in line with the subjects' Attach module
                        buttons, whose rows end in the 2.25rem RowMenu. */}
                    <span aria-hidden="true" style={{ flex: "none", height: "2.25rem", width: "2.25rem" }} />
                  </div>
                )}
              </div>
              {mocks === null ? (
                <p className="panel-empty">Full-length mocks sit apart from the subjects: one section per course, tests only.</p>
              ) : mocks.items.length === 0 ? (
                <p className="panel-empty">No full mocks yet.</p>
              ) : (
                <SortableList
                  action={reorderSectionItemsAction.bind(null, courseId, mocks.id)}
                  items={mockRows(mocks.items)}
                  label="Full mocks"
                />
              )}
            </section>
          </ContentSaveGroup>

          <PanelLink
            className="button button--secondary admin-add-subject"
            name="add-subject"
            title="Add a subject"
          >
            <Icon name="plus" />
            Add a subject
          </PanelLink>
        </div>
      </ScrollPanel>
    </ContentSaveGroup>
  );
}

export function CurriculumConfirmations({ attached, courseId, panel, selection, sections }: CurriculumBuilderProps & {
  panel?: string;
  selection: { item: number | null; module: number | null; section: number | null };
}) {
  const selectedSection = sections.find((section) => section.id === selection.section);
  const selectedItem = sections.flatMap((section) => section.items).find((item) => item.id === selection.item);
  const selectedModule = selectedSection === undefined
    ? undefined
    : attached.get(selectedSection.id)?.find((module) => module.moduleId === selection.module);
  return (
    <>
      <Modal current={panel} drop={["item"]} name="remove-item" title="Remove item">
        <ContentSaveForm action={removeItemAction} className="stack-form" messages={curriculumMessages}>
          {selectedItem ? (
            <>
              <p>Remove {selectedItem.title} from this course?</p>
              <Hidden fields={{ courseId, itemId: selectedItem.id }} />
              <SubmitButton pendingLabel="Removing…" variant="danger">Remove</SubmitButton>
            </>
          ) : <p>The item is no longer on this course.</p>}
          <PanelClose>{selectedItem ? "Cancel" : "Done"}</PanelClose>
        </ContentSaveForm>
      </Modal>
      <Modal current={panel} drop={["section"]} name="remove-section" title="Remove section">
        <ContentSaveForm action={removeSectionAction} className="stack-form" messages={curriculumMessages}>
          {selectedSection ? (
            <>
              <p>Remove {selectedSection.title} and its curriculum from this course?</p>
              <Hidden fields={{ courseId, sectionId: selectedSection.id }} />
              <SubmitButton pendingLabel="Removing…" variant="danger">Remove</SubmitButton>
            </>
          ) : <p>The section is no longer on this course.</p>}
          <PanelClose>{selectedSection ? "Cancel" : "Done"}</PanelClose>
        </ContentSaveForm>
      </Modal>
      <Modal current={panel} drop={["module", "section"]} name="detach-module" title="Detach module">
        <ContentSaveForm action={detachModuleAction} className="stack-form" messages={curriculumMessages}>
          {selectedModule && selectedSection ? (
            <>
              <p>Detach {selectedModule.title} from {selectedSection.title}?</p>
              <Hidden fields={{ courseId, moduleId: selectedModule.moduleId, sectionId: selectedSection.id }} />
              <SubmitButton pendingLabel="Detaching…" variant="danger">Detach</SubmitButton>
            </>
          ) : <p>The module is no longer attached to this section.</p>}
          <PanelClose>{selectedModule ? "Cancel" : "Done"}</PanelClose>
        </ContentSaveForm>
      </Modal>
    </>
  );
}
