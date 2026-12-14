import Link from "next/link";
import type { ReactNode } from "react";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { Hidden, RefSelect } from "@/features/curriculum/components/curriculum-builder";
import { ItemTypeIcon } from "@/features/curriculum/components/item-type-icon";
import { itemTypeLabels } from "@/features/curriculum/curriculum";
import type { PickerPage } from "@/features/curriculum/queries/list-picker";
import { Panel, PanelLink, SortableList, SubmitButton, type SortableItem } from "@/shared/ui";

import {
  addModuleItemAction,
  duplicateModuleAction,
  removeModuleItemAction,
  renameModuleAction,
} from "../actions/module-actions";
import { reorderModuleItemsAction } from "../actions/reorder";
import { moduleMessages, moduleTitleMaxLength, type ModuleMessage } from "../modules";
import type { ModuleDetail, ModuleItem } from "../queries/get-module";

export type ModulePickerName = "documentsPage" | "mocksPage" | "videosPage";

interface ModuleDetailProps {
  documents: PickerPage;
  message: ModuleMessage | null;
  mocks: PickerPage;
  module: ModuleDetail;
  panel: string | string[] | undefined;
  profile: Profile;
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

function itemRows(moduleId: number, items: ModuleItem[]): SortableItem[] {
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
        <form action={removeModuleItemAction}>
          <Hidden fields={{ itemId: item.id, moduleId }} />
          <SubmitButton compact pendingLabel="Removing…" variant="ghost">
            <Icon name="trash" />
            <span className="visually-hidden">Remove {item.title}</span>
          </SubmitButton>
        </form>
      </>
    ),
  }));
}

export function ModuleDetailScreen({ documents, message, mocks, module, panel, profile, videos }: ModuleDetailProps) {
  const notice = message ? moduleMessages[message] : null;
  const pages = { documentsPage: documents.page, mocksPage: mocks.page, videosPage: videos.page };
  // A refused add does not say which kind it was, so every choice opens.
  const refused = message === "item-failed";
  const current = refused ? "add-item" : panel;
  const libraryForm = (type: "document" | "test" | "video", label: string, button: string, page: PickerPage, name: ModulePickerName, empty: string) => (
    <form action={addModuleItemAction} className="stack-form">
      <Hidden fields={{ moduleId: module.id, type }} />
      {page.options.length === 0 ? <p className="muted">{empty}</p> : <RefSelect label={label} page={page} />}
      <Pager id={module.id} name={name} page={page} pages={pages} />
      {page.options.length === 0 ? null : <SubmitButton pendingLabel="Adding…">{button}</SubmitButton>}
    </form>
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
          <form action={duplicateModuleAction}>
            <Hidden fields={{ moduleId: module.id }} />
            <SubmitButton pendingLabel="Duplicating…" variant="ghost">
              Duplicate
            </SubmitButton>
          </form>
          <PanelLink className="button button--primary" name="add-item" title="Add an item">
            <Icon name="plus" />
            Add item
          </PanelLink>
        </>
      }
      back={{ href: "/admin/modules", label: "Modules" }}
      description={module.programmes.length === 0 ? "Not used in any course yet." : `Used in ${module.programmes.map((programme) => programme.title).join(", ")}.`}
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
          <SortableList
            action={reorderModuleItemsAction.bind(null, module.id)}
            items={itemRows(module.id, module.items)}
            label={`Items in ${module.title}`}
          />
        )}
      </section>

      <section className="card">
        <div className="card__head">
          <h3>Used in</h3>
        </div>
        <p className="muted">Attach a module to a course from the course&apos;s page.</p>
        {module.programmes.length === 0 ? (
          <p className="panel-empty">Not attached to any course yet.</p>
        ) : (
          <ul>
            {module.programmes.map((programme) => (
              <li key={programme.id}>
                <Link href={`/admin/courses/${programme.id}`}>{programme.title}</Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card admin-settings" id="settings">
        <div className="card__head">
          <h3>Settings</h3>
        </div>
        <form action={renameModuleAction} className="stack-form">
          <Hidden fields={{ moduleId: module.id }} />
          <label className="field">
            <span className="field__label">Module title</span>
            <input className="input" defaultValue={module.title} maxLength={moduleTitleMaxLength} name="title" required type="text" />
          </label>
          <SubmitButton pendingLabel="Saving…" variant="secondary">
            Rename
          </SubmitButton>
        </form>
        <div className="admin-settings__danger">
          <Link className="button button--danger" href={`/admin/delete/module/${module.id}`}>
            <Icon name="trash" />
            Delete module
          </Link>
        </div>
      </section>

      <Panel current={current} drop={["m", "documentsPage", "mocksPage", "videosPage"]} name="add-item" title="Add an item">
        <div className="stack-form">
          <p className="muted">Added at the end. Reorder anytime.</p>
          {option(
            "video",
            "From the video library",
            refused || videos.page > 1,
            libraryForm("video", "Video", "Add video", videos, "videosPage", "No videos in the library yet. Upload one under Videos."),
          )}
          {option(
            "text",
            "Write text right here",
            refused,
            <form action={addModuleItemAction} className="stack-form">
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
            </form>,
          )}
          {option(
            "document",
            "A PDF from the library",
            refused || documents.page > 1,
            libraryForm("document", "Document", "Add document", documents, "documentsPage", "No documents in the library yet. Upload one under Documents."),
          )}
          {option(
            "test",
            "Any published mock or topic test",
            refused || mocks.page > 1,
            libraryForm("test", "Mock", "Add test", mocks, "mocksPage", "No mocks built yet. Build one under Mock tests first."),
          )}
        </div>
      </Panel>
    </RoleShell>
  );
}
