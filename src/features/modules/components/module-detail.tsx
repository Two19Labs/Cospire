import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { Hidden, MoveButtons, RefSelect } from "@/features/curriculum/components/curriculum-builder";
import { ItemTypeIcon } from "@/features/curriculum/components/item-type-icon";
import { itemTypeLabels } from "@/features/curriculum/curriculum";
import type { PickerPage } from "@/features/curriculum/queries/list-picker";
import { DeleteLink } from "@/features/delete/components/delete-link";
import { SubmitButton } from "@/shared/ui";

import {
  addModuleItemAction,
  duplicateModuleAction,
  moveModuleItemAction,
  removeModuleItemAction,
  renameModuleAction,
} from "../actions/module-actions";
import { moduleMessages, moduleTitleMaxLength, type ModuleMessage } from "../modules";
import type { ModuleDetail } from "../queries/get-module";

export type ModulePickerName = "documentsPage" | "mocksPage" | "videosPage";

interface ModuleDetailProps {
  documents: PickerPage;
  message: ModuleMessage | null;
  mocks: PickerPage;
  module: ModuleDetail;
  profile: Profile;
  videos: PickerPage;
}

function Pager({ id, name, page, pages }: { id: number; name: ModulePickerName; page: PickerPage; pages: Record<ModulePickerName, number> }) {
  if (page.pageCount <= 1) return null;
  const href = (target: number) =>
    `/admin/modules/${id}?${new URLSearchParams(
      Object.entries({ ...pages, [name]: target }).map(([key, value]) => [key, String(value)]),
    ).toString()}#add-item`;
  return (
    <p className="muted">
      Page {page.page} of {page.pageCount}
      {page.page > 1 ? <> · <Link href={href(page.page - 1)}>Previous</Link></> : null}
      {page.page < page.pageCount ? <> · <Link href={href(page.page + 1)}>Next</Link></> : null}
    </p>
  );
}

export function ModuleDetailScreen({ documents, message, mocks, module, profile, videos }: ModuleDetailProps) {
  const notice = message ? moduleMessages[message] : null;
  const pages = { documentsPage: documents.page, mocksPage: mocks.page, videosPage: videos.page };
  // A disclosure stays closed until its own form has just been used or its
  // picker paged. A refused add does not say which kind it was, so all open.
  const refused = message === "item-failed";
  const libraryForm = (type: "document" | "test" | "video", heading: string, label: string, button: string, page: PickerPage, name: ModulePickerName, empty: string) => (
    <details className="admin-sub" open={refused || page.page > 1}>
      <summary>{heading}</summary>
      <form action={addModuleItemAction} className="stack-form">
        <Hidden fields={{ moduleId: module.id, type }} />
        {page.options.length === 0 ? <p className="muted">{empty}</p> : <RefSelect label={label} page={page} />}
        <Pager id={module.id} name={name} page={page} pages={pages} />
        {page.options.length === 0 ? null : <SubmitButton pendingLabel="Adding…">{button}</SubmitButton>}
      </form>
    </details>
  );

  return (
    <RoleShell
      actions={
        <>
          <form action={duplicateModuleAction}>
            <Hidden fields={{ moduleId: module.id }} />
            <SubmitButton pendingLabel="Duplicating…" variant="secondary">
              Duplicate module
            </SubmitButton>
          </form>
          <DeleteLink id={module.id} type="module" />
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

      <section className="panel" id="items">
        {module.items.length === 0 ? (
          <p className="panel-empty">No items yet. Add the first one below.</p>
        ) : (
          <ol className="round-list">
            {module.items.map((item, index) => (
              <li className="round-row" key={item.id}>
                <ItemTypeIcon type={item.type} />
                <div className="round-row__main">
                  <h3>{item.title}</h3>
                  <p>{itemTypeLabels[item.type]}</p>
                </div>
                <div className="round-row__actions">
                  <MoveButtons
                    action={moveModuleItemAction}
                    fields={{ itemId: item.id, moduleId: module.id }}
                    first={index === 0}
                    last={index === module.items.length - 1}
                  />
                  <form action={removeModuleItemAction}>
                    <Hidden fields={{ itemId: item.id, moduleId: module.id }} />
                    <SubmitButton compact pendingLabel="Removing…" variant="danger">
                      Remove
                    </SubmitButton>
                  </form>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>


      <details className="panel admin-add" id="add-item" open={refused || message === "created" || message === "item-added" || documents.page > 1 || mocks.page > 1 || videos.page > 1}>
        <summary>
          <span className="button button--primary"><Icon name="plus" />Add an item</span>
        </summary>
        <div className="panel__header">
          <div>
            <h2>Add an item</h2>
            <p className="muted">Added items go to the end. To add a new video or PDF, upload it to its library first.</p>
          </div>
        </div>
        {libraryForm("video", "Video", "Video", "Add video", videos, "videosPage", "No videos in the library yet. Upload one under Videos.")}
        {libraryForm("document", "Document", "Document", "Add document", documents, "documentsPage", "No documents in the library yet. Upload one under Documents.")}
        {libraryForm("test", "Test", "Mock", "Add test", mocks, "mocksPage", "No mocks built yet. Build one under Mock tests first.")}
        <details className="admin-sub" open={refused}>
        <summary>Reading</summary>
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
        </form>
        </details>
      </details>

      <section className="panel">
        <div className="panel__header">
          <div>
            <h2>Used in</h2>
            <p className="muted">Attach a module to a course from the course&apos;s page.</p>
          </div>
        </div>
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

      <section className="panel" id="settings">
        <div className="panel__header"><h2>Settings</h2></div>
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
      </section>
    </RoleShell>
  );
}
