import { ScrollPanel } from "@/shared/ui/scroll-panel";
import { SummaryCard, SummaryCardGrid } from "@/shared/ui/summary-card";
import { ContentSaveForm } from "@/features/curriculum/components/content-save-form";
import Link from "next/link";
import type { ReactNode } from "react";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { Hidden, RefSelect } from "@/features/curriculum/components/curriculum-builder";
import { ItemTypeIcon } from "@/features/curriculum/components/item-type-icon";
import { itemTypeLabels } from "@/features/curriculum/curriculum";
import type { PickerPage } from "@/features/curriculum/queries/list-picker";
import { UploadForm } from "@/features/documents/components/upload-form";
import { createTopicTestAction } from "@/features/question-bank/actions/topic-test-actions";
import { VideoUploadForm } from "@/features/video/components/video-upload-form";
import { Modal, Panel, PanelClose, WorkPopup, PanelLink, SortableList, SubmitButton, type SortableItem } from "@/shared/ui";

import {
  addModuleItemAction,
  duplicateModuleAction,
  removeModuleItemAction,
  renameModuleAction,
  updateReadingAction,
} from "../actions/module-actions";
import { reorderModuleItemsAction } from "../actions/reorder";
import {
  describeItemImpact,
  moduleMessages,
  moduleTitleMaxLength,
  plural,
  type ItemImpactCourse,
  type ModuleMessage,
} from "../modules";
import type { ModuleDetail, ModuleItem } from "../queries/get-module";

export type ModulePickerName = "documentsPage" | "videosPage";

interface ModuleDetailProps {
  children?: ReactNode;
  documents: PickerPage;
  itemId: number | null;
  message: ModuleMessage | null;
  module: ModuleDetail;
  panel: string | string[] | undefined;
  profile: Profile;
  removeImpact: ItemImpactCourse[];
  videos: PickerPage;
}

function Pager({ id, name, page, pages }: { id: number; name: ModulePickerName; page: PickerPage; pages: Record<ModulePickerName, number> }) {
  if (page.pageCount <= 1) return null;
  const href = (target: number) =>
    `/admin/modules/${id}?${new URLSearchParams(
      Object.entries({ panel: "add-item", ...pages, [name]: target }).map(([key, value]) => [key, String(value)]),
    ).toString()}`;
  return (
    <p className="muted">
      Page {page.page} of {page.pageCount}
      {page.page > 1 ? <> · <Link href={href(page.page - 1)}>Previous</Link></> : null}
      {page.page < page.pageCount ? <> · <Link href={href(page.page + 1)}>Next</Link></> : null}
    </p>
  );
}

function itemRows(items: ModuleItem[]): SortableItem[] {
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
        {item.type === "text" ? (
          <PanelLink
            className="button button--ghost button--compact"
            extra={{ item: item.id }}
            kind="drawer"
            name="edit-reading"
            title="Edit reading"
          >
            <Icon name="pencil" />
            <span className="visually-hidden">Edit {item.title}</span>
          </PanelLink>
        ) : null}
        {item.type === "test" && item.refId !== null ? (
          <Link className="button button--ghost button--compact" href={`/admin/mocks/${item.refId}`} title="Edit test">
            <Icon name="pencil" />
            <span className="visually-hidden">Edit {item.title}</span>
          </Link>
        ) : null}
        <PanelLink
          className="button button--ghost button--compact"
          extra={{ item: item.id }}
          kind="modal"
          name="remove-item"
          title="Remove item"
        >
          <Icon name="trash" />
          <span className="visually-hidden">Remove {item.title}</span>
        </PanelLink>
      </>
    ),
  }));
}

export function ModuleDetailScreen({ children, documents, itemId, message, module, panel, profile, removeImpact, videos }: ModuleDetailProps) {
  const notice = message ? moduleMessages[message] : null;
  const pages = { documentsPage: documents.page, videosPage: videos.page };
  // A refused add does not say which kind it was, so every choice opens.
  const refused = message === "item-failed" || message === "topic-test-failed";
  const current = panel ?? (refused ? "add-item" : undefined);
  const selectedItem = module.items.find((item) => item.id === itemId);
  const selectedReading = selectedItem?.type === "text" ? selectedItem : undefined;
  const impact = describeItemImpact(removeImpact);
  const impactHasProgress = removeImpact.some((course) => course.students > 0);
  const libraryForm = (type: "document" | "test" | "video", label: string, button: string, page: PickerPage, name: ModulePickerName, empty: string) => (
    <ContentSaveForm action={addModuleItemAction} messages={moduleMessages} className="stack-form">
      <Hidden fields={{ moduleId: module.id, type }} />
      {page.options.length === 0 ? <p className="muted">{empty}</p> : <RefSelect label={label} page={page} />}
      <Pager id={module.id} name={name} page={page} pages={pages} />
      {page.options.length === 0 ? null : <SubmitButton pendingLabel="Adding…">{button}</SubmitButton>}
    </ContentSaveForm>
  );
  const option = (type: ModuleItem["type"], subtitle: string, open: boolean, form: ReactNode) => (
    <details className="admin-module-type" open={open} key={type}>
      <summary>
        <ItemTypeIcon type={type} />
        <span className="admin-module-type__text">
          <span className="t">{itemTypeLabels[type]}</span>
          <span className="s">{subtitle}</span>
        </span>
      </summary>
      {form}
    </details>
  );

  return (
    <RoleShell
      actions={
        <>
          <ContentSaveForm action={duplicateModuleAction} messages={moduleMessages}>
            <Hidden fields={{ moduleId: module.id }} />
            <SubmitButton pendingLabel="Duplicating…" variant="ghost">
              Duplicate
            </SubmitButton>
          </ContentSaveForm>
          <PanelLink className="button button--primary" kind="work" name="add-item" title="Add an item">
            <Icon name="plus" />
            Add item
          </PanelLink>
        </>
      }
      back={{ href: "/admin/modules", label: "Modules" }}
      profile={profile}
      title={module.title}
    >
      {notice ? (
        <p className={`notice ${notice.error ? "notice--error" : "notice--success"}`} role={notice.error ? "alert" : undefined}>
          {notice.text}
        </p>
      ) : null}

      <section className={module.items.length === 0 ? "card" : "card flush"} id="items">
        {module.items.length === 0 ? (
          <p className="panel-empty">No items yet. Add the first one.</p>
        ) : (
          <ScrollPanel height={module.items.length > 15 ? "max(12rem, calc(100dvh - 260px))" : "auto"} label="Module items">
            <SortableList
              action={reorderModuleItemsAction.bind(null, module.id)}
              items={itemRows(module.items)}
              label={`Items in ${module.title}`}
            />
          </ScrollPanel>
        )}
      </section>

      <SummaryCardGrid>
        <SummaryCard
          edit={{ panel: "rename-module", panelTitle: "Rename module" }}
          lines={[module.title, plural(module.items.length, "item")]}
          title="Module details"
        />
        <SummaryCard
          lines={[
            module.programmes.length === 0 ? "No courses use this module yet." : plural(module.programmes.length, "course"),
            module.programmes.length > 0 ? (
              <ScrollPanel height={module.programmes.length > 15 ? "16rem" : "auto"} label="Courses using this module">
                <ul>
                  {module.programmes.map((programme) => (
                    <li key={programme.id}>
                      <Link href={`/admin/courses/${programme.id}`}>{programme.title}</Link>
                    </li>
                  ))}
                </ul>
              </ScrollPanel>
            ) : null,
          ]}
          title="Used in"
        />
      </SummaryCardGrid>

      <Modal current={current} drop={["item", "m"]} name="remove-item" title="Remove item">
        <ContentSaveForm action={removeModuleItemAction} className="stack-form" messages={moduleMessages}>
          {selectedItem ? (
            <>
              <p>Remove {selectedItem.title} from this module?</p>
              <Hidden fields={{ itemId: selectedItem.id, moduleId: module.id }} />
              {impact ? (
                <p className={impactHasProgress ? "notice notice--warn" : "callout"}>{impact}</p>
              ) : null}
              <SubmitButton pendingLabel="Removing…" variant="danger">Remove</SubmitButton>
            </>
          ) : <p>The item is no longer in this module.</p>}
          <PanelClose>{selectedItem ? "Cancel" : "Done"}</PanelClose>
        </ContentSaveForm>
      </Modal>
      <Panel current={current} drop={["item", "m"]} name="edit-reading" title="Edit reading">
        <ContentSaveForm action={updateReadingAction} messages={moduleMessages} className="stack-form">
          {selectedReading ? (
            <>
              <Hidden fields={{ itemId: selectedReading.id, moduleId: module.id }} />
              <label className="field">
                <span className="field__label">Title</span>
                <input
                  className="input"
                  defaultValue={selectedReading.title}
                  key={selectedReading.id}
                  maxLength={200}
                  name="title"
                  required
                  type="text"
                />
              </label>
              <label className="field">
                <span className="field__label">Text</span>
                <textarea
                  className="input input--area"
                  defaultValue={selectedReading.body ?? ""}
                  key={`body-${selectedReading.id}`}
                  maxLength={20000}
                  name="body"
                  required
                  rows={8}
                />
              </label>
              <SubmitButton pendingLabel="Saving…" variant="secondary">Save reading</SubmitButton>
            </>
          ) : <p>The reading is no longer in this module.</p>}
          <PanelClose>{selectedReading ? "Cancel" : "Done"}</PanelClose>
        </ContentSaveForm>
      </Panel>
      <Panel current={current} drop={["m"]} name="rename-module" title="Rename module">
        <ContentSaveForm action={renameModuleAction} messages={moduleMessages} className="stack-form">
          <Hidden fields={{ moduleId: module.id }} />
          <label className="field">
            <span className="field__label">Module title</span>
            <input className="input" defaultValue={module.title} maxLength={moduleTitleMaxLength} name="title" required type="text" />
          </label>
          <SubmitButton pendingLabel="Saving…" variant="secondary">
            Rename
          </SubmitButton>
        </ContentSaveForm>
      </Panel>

      <section className="card admin-settings" id="settings">
        <div className="admin-settings__danger">
          <Link className="button button--danger" href={`/admin/delete/module/${module.id}`}>
            <Icon name="trash" />
            Delete module
          </Link>
        </div>
      </section>

      <WorkPopup current={current} drop={["m", "documentsPage", "mocksPage", "videosPage"]} name="add-item" title="Add an item">
        <div className="stack-form">
          <p className="muted">Added at the end. Reorder anytime.</p>
          {option(
            "video",
            "From the video library",
            refused || videos.page > 1,
            <>
              {libraryForm(
                "video",
                "Video",
                "Add video",
                videos,
                "videosPage",
                "No videos in the library yet. Upload one below.",
              )}
              <p className="muted">
                Or upload a new video: it goes to the Videos library and is added to this module.
              </p>
              <VideoUploadForm moduleId={module.id} />
            </>,
          )}
          {option(
            "text",
            "Write text right here",
            refused,
            <ContentSaveForm action={addModuleItemAction} messages={moduleMessages} className="stack-form">
              <Hidden fields={{ moduleId: module.id, type: "text" }} />
              <label className="field">
                <span className="field__label">Title</span>
                <input className="input" maxLength={200} name="title" required type="text" />
              </label>
              <label className="field">
                <span className="field__label">Text</span>
                <textarea className="input input--area" maxLength={20000} name="body" required rows={6} />
              </label>
              <SubmitButton pendingLabel="Adding…">Add reading</SubmitButton>
            </ContentSaveForm>,
          )}
          {option(
            "document",
            "A PDF from the library",
            refused || documents.page > 1,
            <>
              {libraryForm(
                "document",
                "Document",
                "Add document",
                documents,
                "documentsPage",
                "No documents in the library yet. Upload one below.",
              )}
              <p className="muted">
                Or upload a new PDF: it goes to the Documents library and is added to this module.
              </p>
              <UploadForm folders={[]} moduleId={module.id} />
            </>,
          )}
          {option(
            "test",
            "A short unproctored topic test for this module",
            refused,
            <div className="stack-form">
              <ContentSaveForm action={createTopicTestAction} messages={moduleMessages} className="stack-form">
                <Hidden fields={{ moduleId: module.id }} />
                <label className="field">
                  <span className="field__label">Topic test title</span>
                  <input className="input" maxLength={160} name="title" required type="text" />
                </label>
                <p className="muted">
                  Published with one untimed section, no proctoring and up to 100 attempts. You add or write its questions next.
                </p>
                <SubmitButton pendingLabel="Creating…">Create topic test</SubmitButton>
              </ContentSaveForm>
              <p className="muted">Or build it from a paper:</p>
              <PanelLink
                className="button button--secondary"
                kind="work"
                name="import-topic"
                title="Import a paper as a topic test"
              >
                Import from a document
              </PanelLink>
            </div>,
          )}
        </div>
      </WorkPopup>
      {children}
    </RoleShell>
  );
}
