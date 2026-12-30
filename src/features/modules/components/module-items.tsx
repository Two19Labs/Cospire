import Link from "next/link";
import type { ReactNode } from "react";

import { Hidden, RefSelect } from "@/features/curriculum/components/curriculum-builder";
import { ContentSaveForm } from "@/features/curriculum/components/content-save-form";
import { ItemTypeIcon } from "@/features/curriculum/components/item-type-icon";
import { RowMenu } from "@/features/curriculum/components/row-menu";
import { itemTypeLabels } from "@/features/curriculum/curriculum";
import type { PickerPage } from "@/features/curriculum/queries/list-picker";
import { Icon } from "@/features/auth/components/icon";
import { UploadForm } from "@/features/documents/components/upload-form";
import { createTopicTestAction } from "@/features/question-bank/actions/topic-test-actions";
import { VideoUploadForm } from "@/features/video/components/video-upload-form";
import { PanelClose, PanelLink, SubmitButton, type SortableItem } from "@/shared/ui";

import { addModuleItemAction, removeModuleItemAction, updateReadingAction } from "../actions/module-actions";
import { moduleMessages } from "../modules";
import type { ModuleItem } from "../queries/get-module";

// A module's items and what can be done with them, shared by the module's own
// page and the course page, where a module opens in place.

export function moduleItemRows(
  items: ModuleItem[],
  panels: { edit: string; extra?: Record<string, number>; remove: string },
): SortableItem[] {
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
            extra={{ ...panels.extra, item: item.id }}
            kind="drawer"
            name={panels.edit}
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
        <RowMenu label={`More actions for ${item.title}`}>
          <PanelLink
            className="button button--danger button--compact row-menu__item"
            extra={{ ...panels.extra, item: item.id }}
            kind="modal"
            name={panels.remove}
            title="Remove item"
          >
            Remove from module
          </PanelLink>
        </RowMenu>
      </>
    ),
  }));
}

export function RemoveModuleItemForm({
  impact,
  impactHasProgress,
  item,
  moduleId,
}: {
  impact: string | null;
  impactHasProgress: boolean;
  item: ModuleItem | undefined;
  moduleId: number;
}) {
  return (
    <ContentSaveForm action={removeModuleItemAction} className="stack-form" messages={moduleMessages}>
      {item ? (
        <>
          <p>Remove {item.title} from this module?</p>
          <Hidden fields={{ itemId: item.id, moduleId }} />
          {impact ? <p className={impactHasProgress ? "notice notice--warn" : "callout"}>{impact}</p> : null}
          <SubmitButton pendingLabel="Removing…" variant="danger">Remove</SubmitButton>
        </>
      ) : <p>The item is no longer in this module.</p>}
      <PanelClose>{item ? "Cancel" : "Done"}</PanelClose>
    </ContentSaveForm>
  );
}

export function EditReadingForm({ item, moduleId }: { item: ModuleItem | undefined; moduleId: number }) {
  const reading = item?.type === "text" ? item : undefined;
  return (
    <ContentSaveForm action={updateReadingAction} messages={moduleMessages} className="stack-form">
      {reading ? (
        <>
          <Hidden fields={{ itemId: reading.id, moduleId }} />
          <label className="field">
            <span className="field__label">Title</span>
            <input className="input" defaultValue={reading.title} key={reading.id} maxLength={200} name="title" required type="text" />
          </label>
          <label className="field">
            <span className="field__label">Text</span>
            <textarea
              className="input input--area"
              defaultValue={reading.body ?? ""}
              key={`body-${reading.id}`}
              maxLength={20000}
              name="body"
              required
              rows={8}
            />
          </label>
          <SubmitButton pendingLabel="Saving…" variant="secondary">Save reading</SubmitButton>
        </>
      ) : <p>The reading is no longer in this module.</p>}
      <PanelClose>{reading ? "Cancel" : "Done"}</PanelClose>
    </ContentSaveForm>
  );
}

type PickerName = "documentsPage" | "videosPage";

// The body of the "Add an item" popup for one module.
export function ModuleAddItem({
  documents,
  importPaper,
  moduleId,
  pageHref,
  refused,
  videos,
}: {
  documents: PickerPage;
  // The way into importing a paper as this module's topic test.
  importPaper: ReactNode;
  moduleId: number;
  pageHref: (name: PickerName, page: number) => string;
  // A refused add does not say which kind it was, so every choice opens.
  refused: boolean;
  videos: PickerPage;
}) {
  const pager = (name: PickerName, page: PickerPage) =>
    page.pageCount <= 1 ? null : (
      <p className="muted">
        Page {page.page} of {page.pageCount}
        {page.page > 1 ? <> · <Link href={pageHref(name, page.page - 1)} scroll={false}>Previous</Link></> : null}
        {page.page < page.pageCount ? <> · <Link href={pageHref(name, page.page + 1)} scroll={false}>Next</Link></> : null}
      </p>
    );
  const libraryForm = (type: "document" | "video", label: string, button: string, page: PickerPage, name: PickerName, empty: string) => (
    <ContentSaveForm action={addModuleItemAction} messages={moduleMessages} className="stack-form">
      <Hidden fields={{ moduleId, type }} />
      {page.options.length === 0 ? <p className="muted">{empty}</p> : <RefSelect label={label} page={page} />}
      {pager(name, page)}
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
    <div className="stack-form">
      <p className="muted">Added at the end. Reorder anytime.</p>
      {option(
        "video",
        "From the video library",
        refused || videos.page > 1,
        <>
          {libraryForm("video", "Video", "Add video", videos, "videosPage", "No videos in the library yet. Upload one below.")}
          <p className="muted">Or upload a new video: it goes to the Videos library and is added to this module.</p>
          <VideoUploadForm moduleId={moduleId} />
        </>,
      )}
      {option(
        "text",
        "Write text right here",
        refused,
        <ContentSaveForm action={addModuleItemAction} messages={moduleMessages} className="stack-form">
          <Hidden fields={{ moduleId, type: "text" }} />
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
          {libraryForm("document", "Document", "Add document", documents, "documentsPage", "No documents in the library yet. Upload one below.")}
          <p className="muted">Or upload a new PDF: it goes to the Documents library and is added to this module.</p>
          <UploadForm folders={[]} moduleId={moduleId} />
        </>,
      )}
      {option(
        "test",
        "A short unproctored topic test for this module",
        refused,
        <div className="stack-form">
          <ContentSaveForm action={createTopicTestAction} messages={moduleMessages} className="stack-form">
            <Hidden fields={{ moduleId }} />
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
          {importPaper}
        </div>,
      )}
    </div>
  );
}
