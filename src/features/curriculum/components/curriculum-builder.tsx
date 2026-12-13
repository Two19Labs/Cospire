import Link from "next/link";

import { ModulePicker } from "@/features/modules/components/module-picker";
import { addMocksSectionAction, detachModuleAction, moveAttachedModuleAction } from "@/features/modules/actions/attachment-actions";
import { hasMocksSection, isMocksSection, type AttachedModule } from "@/features/modules/attachments";
import type { ModuleListPage } from "@/features/modules/queries/list-modules";
import { buildModuleHref } from "@/features/modules/modules";
import { UploadForm } from "@/features/documents/components/upload-form";
import { VideoUploadForm } from "@/features/video/components/video-upload-form";
import { SubmitButton } from "@/shared/ui";

import {
  addItemAction,
  addSectionAction,
  moveItemAction,
  moveSectionAction,
  removeItemAction,
  removeSectionAction,
} from "../actions/curriculum-builder";
import { curriculumMessages, itemTypeLabels, type CurriculumMessage } from "../curriculum";
import type { CurriculumSection } from "../queries/get-curriculum";
import type { PickerPage } from "../queries/list-picker";
import { ItemTypeIcon } from "./item-type-icon";
import { SectionField } from "./section-field";

// The curriculum builder: ordered sections, each an ordered list of mixed
// items. Every control is a plain form posting a Server Action, so it works
// with JavaScript disabled, except the two uploads: a file goes from the browser
// straight to VdoCipher or Storage, never through this server (manual §8).

interface CurriculumBuilderProps {
  courseId: number;
  attached: Map<number, AttachedModule[]>;
  documents: PickerPage;
  message: CurriculumMessage | null;
  modulePicker: ModuleListPage;
  moduleSearch: string;
  mocks: PickerPage;
  sections: CurriculumSection[];
  videos: PickerPage;
}

export function Hidden({ fields }: { fields: Record<string, string | number> }) {
  return (
    <>
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} name={name} type="hidden" value={value} />
      ))}
    </>
  );
}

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

type PickerName = "documentsPage" | "mocksPage" | "videosPage";

function PickerPager({
  courseId,
  name,
  pages,
  page,
}: {
  courseId: number;
  name: PickerName;
  // Every picker's current page, so paging one keeps the others where they are.
  pages: Record<PickerName, number>;
  page: PickerPage;
}) {
  if (page.pageCount <= 1) return null;
  const href = (target: number) =>
    `/admin/courses/${courseId}?${new URLSearchParams(
      Object.entries({ ...pages, [name]: target }).map(([key, value]) => [key, String(value)]),
    ).toString()}#add-item`;
  return (
    <p className="muted">
      Page {page.page} of {page.pageCount}
      {page.page > 1 ? (
        <>
          {" · "}
          <Link href={href(page.page - 1)}>Previous</Link>
        </>
      ) : null}
      {page.page < page.pageCount ? (
        <>
          {" · "}
          <Link href={href(page.page + 1)}>Next</Link>
        </>
      ) : null}
    </p>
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

function AttachedModules({
  courseId,
  modules,
  sectionId,
}: {
  courseId: number;
  modules: AttachedModule[];
  sectionId: number;
}) {
  return (
    <div className="stack-form">
      <h3>Modules</h3>
      {modules.length === 0 ? (
        <p className="muted">No modules attached. Attach one from the library below.</p>
      ) : (
        <ol className="round-list">
          {modules.map((module, index) => (
            <li className="round-row" key={module.moduleId}>
              <span aria-hidden="true" className="round-number">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="round-row__main">
                <h3>
                  <Link className="title-link" href={buildModuleHref(module.moduleId)}>
                    {module.title}
                  </Link>
                </h3>
                <p>
                  {module.itemCount} item{module.itemCount === 1 ? "" : "s"}
                </p>
              </div>
              <div className="round-row__actions">
                <MoveButtons
                  action={moveAttachedModuleAction}
                  fields={{ courseId, moduleId: module.moduleId, sectionId }}
                  first={index === 0}
                  last={index === modules.length - 1}
                />
                <form action={detachModuleAction}>
                  <Hidden fields={{ courseId, moduleId: module.moduleId, sectionId }} />
                  <SubmitButton compact pendingLabel="Detaching…" variant="danger">
                    Detach
                  </SubmitButton>
                </form>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function CurriculumBuilder({
  attached,
  courseId,
  documents,
  message,
  modulePicker,
  moduleSearch,
  mocks,
  sections,
  videos,
}: CurriculumBuilderProps) {
  const notice = message ? curriculumMessages[message] : null;
  // A disclosure stays closed until something it owns has just happened: a
  // message from its own form, or a picker paged or searched. Otherwise the
  // curriculum is what the admin sees first.
  const is = (...keys: CurriculumMessage[]) => (message ? keys.includes(message) : false);
  const openModule = is("module-attached", "module-already-attached", "module-attach-failed") || Boolean(moduleSearch) || modulePicker.page > 1;
  const openSubject = is("section-added", "section-failed");
  const openVideoUpload = is("video-uploaded", "upload-not-placed");
  const openDocumentUpload = is("document-uploaded", "upload-not-placed");
  // A refused add does not say which kind it was, so every library form opens.
  const openVideoLibrary = is("item-failed") || videos.page > 1;
  const openDocumentLibrary = is("item-failed") || documents.page > 1;
  const openTest = is("item-failed") || mocks.page > 1;
  const openReading = is("item-failed");
  const openItems =
    is("item-added", "item-failed", "document-uploaded", "video-uploaded", "upload-not-placed") ||
    openVideoLibrary || openDocumentLibrary || openTest;
  const pages = { documentsPage: documents.page, mocksPage: mocks.page, videosPage: videos.page };
  // Videos, documents and readings go in subjects; the full-mocks section
  // takes tests only (a database trigger enforces it).
  const subjects = sections.filter((section) => !isMocksSection(section));
  const programme = {
    courseId,
    sections: subjects.map((section) => ({ id: section.id, title: section.title })),
  };

  return (
    <>
      <div className="section-heading" id="curriculum">
        <h2>Curriculum</h2>
        <p>
          Subjects in order. Each holds modules from the library, in order, and
          can hold tests of its own; the full mocks sit apart.
          Every item is open to a student on this course: granting the
          course grants everything in it.
        </p>
      </div>

      {notice ? (
        <p
          className={`notice ${notice.error ? "notice--error" : "notice--success"}`}
          role={notice.error ? "alert" : undefined}
        >
          {notice.text}
        </p>
      ) : null}

      {sections.length === 0 ? (
        <section className="panel">
          <p className="panel-empty">No subjects yet. Add the first one below.</p>
        </section>
      ) : null}

      {sections.map((section, sectionIndex) => (
        <section className="panel" key={section.id}>
          <div className="panel__header">
            <div>
              <h2>{section.title}</h2>
              <p className="muted">
                {isMocksSection(section) ? "Full mocks (tests only)" : `Subject ${sectionIndex + 1}`} ·{" "}
                {section.items.length} item{section.items.length === 1 ? "" : "s"}
              </p>
            </div>
            <div className="round-row__actions">
              <MoveButtons
                action={moveSectionAction}
                fields={{ courseId, sectionId: section.id }}
                first={sectionIndex === 0}
                last={sectionIndex === sections.length - 1}
              />
              <form action={removeSectionAction}>
                <Hidden fields={{ courseId, sectionId: section.id }} />
                <SubmitButton compact pendingLabel="Removing…" variant="danger">
                  Remove {isMocksSection(section) ? "mocks" : "subject"}
                </SubmitButton>
              </form>
            </div>
          </div>
          {isMocksSection(section) ? null : (
            <AttachedModules
              courseId={courseId}
              modules={attached.get(section.id) ?? []}
              sectionId={section.id}
            />
          )}
          {section.items.length === 0 ? (
            <p className="panel-empty">
              {isMocksSection(section) ? "No full mocks yet." : "No tests or other items directly in this subject."}
            </p>
          ) : (
            <ol className="round-list">
              {section.items.map((item, itemIndex) => (
                <li className="round-row" key={item.id}>
                  <ItemTypeIcon type={item.type} />
                  <div className="round-row__main">
                    <h3>{item.title}</h3>
                    <p>{itemTypeLabels[item.type]}</p>
                  </div>
                  <div className="round-row__actions">
                    <MoveButtons
                      action={moveItemAction}
                      fields={{ courseId, itemId: item.id, sectionId: section.id }}
                      first={itemIndex === 0}
                      last={itemIndex === section.items.length - 1}
                    />
                    <form action={removeItemAction}>
                      <Hidden fields={{ courseId, itemId: item.id }} />
                      <SubmitButton
                        compact
                        pendingLabel="Removing…"
                        variant="danger"
                      >
                        Remove
                      </SubmitButton>
                    </form>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      ))}

      {subjects.length === 0 ? null : (
        <ModulePicker
          courseId={courseId}
          pages={pages}
          open={openModule}
          picker={modulePicker}
          search={moduleSearch}
          subjects={subjects}
        />
      )}

      {hasMocksSection(sections) ? null : (
        <section className="panel">
          <div className="panel__header">
            <div>
              <h2>Full mocks</h2>
              <p className="muted">Full-length mocks shown separately from the subjects. One per course; tests only.</p>
            </div>
            <form action={addMocksSectionAction}>
              <Hidden fields={{ courseId }} />
              <SubmitButton pendingLabel="Adding…" variant="secondary">
                Add full mocks
              </SubmitButton>
            </form>
          </div>
        </section>
      )}

      <details className="panel admin-disclosure" id="add-subject" open={openSubject}>
        <summary>Add a subject</summary>
        <form action={addSectionAction} className="stack-form admin-disclosure__body">
          <Hidden fields={{ courseId }} />
          <label className="field">
            <span className="field__label">Subject title</span>
            <input className="input" maxLength={200} name="title" required type="text" />
          </label>
          <SubmitButton pendingLabel="Adding…">Add subject</SubmitButton>
        </form>
      </details>

      {sections.length === 0 ? null : (
        <details className="panel admin-disclosure" id="add-item" open={openItems}>
          <summary>Add an item</summary>
          <div className="admin-disclosure__body">
          <p className="muted">Added items go to the end of the chosen section.</p>

          <details className="admin-sub" open={openVideoUpload}>
          <summary>Upload a video</summary>
          <div className="stack-form">
            <p className="muted">Upload a new video: it goes to the Videos library and into the chosen section.</p>
            <VideoUploadForm programme={programme} />
          </div>
          </details>

          <details className="admin-sub" open={openVideoLibrary}>
          <summary>Video from the library</summary>
          <form action={addItemAction} className="stack-form">
            <Hidden fields={{ courseId, type: "video" }} />
            <SectionField sections={subjects} />
            {videos.options.length === 0 ? (
              <p className="muted">No videos in the library yet. Upload one above.</p>
            ) : (
              <RefSelect label="Video" page={videos} />
            )}
            <PickerPager courseId={courseId} name="videosPage" pages={pages} page={videos} />
            {videos.options.length === 0 ? null : (
              <SubmitButton pendingLabel="Adding…">Add video</SubmitButton>
            )}
          </form>
          </details>

          <details className="admin-sub" open={openDocumentUpload}>
          <summary>Upload a PDF</summary>
          <div className="stack-form">
            <p className="muted">Upload a new PDF: it goes to the Documents library and into the chosen section.</p>
            <UploadForm folders={[]} programme={programme} />
          </div>
          </details>

          <details className="admin-sub" open={openDocumentLibrary}>
          <summary>Document from the library</summary>
          <form action={addItemAction} className="stack-form">
            <Hidden fields={{ courseId, type: "document" }} />
            <SectionField sections={subjects} />
            {documents.options.length === 0 ? (
              <p className="muted">No documents in the library yet. Upload one above.</p>
            ) : (
              <RefSelect label="Document" page={documents} />
            )}
            <PickerPager
              courseId={courseId}
              name="documentsPage"
              pages={pages}
              page={documents}
            />
            {documents.options.length === 0 ? null : (
              <SubmitButton pendingLabel="Adding…">Add document</SubmitButton>
            )}
          </form>
          </details>

          <details className="admin-sub" open={openTest}>
          <summary>Test</summary>
          <form action={addItemAction} className="stack-form">
            <Hidden fields={{ courseId, type: "test" }} />
            <SectionField sections={sections} />
            {mocks.options.length === 0 ? (
              <p className="muted">No mocks built yet. Build one under Mock tests first.</p>
            ) : (
              <RefSelect label="Mock" page={mocks} />
            )}
            <PickerPager
              courseId={courseId}
              name="mocksPage"
              pages={pages}
              page={mocks}
            />
            {mocks.options.length === 0 ? null : (
              <SubmitButton pendingLabel="Adding…">Add test</SubmitButton>
            )}
          </form>
          </details>

          <details className="admin-sub" open={openReading}>
          <summary>Reading</summary>
          <form action={addItemAction} className="stack-form">
            <Hidden fields={{ courseId, type: "text" }} />
            <SectionField sections={subjects} />
            <label className="field">
              <span className="field__label">Title</span>
              <input className="input" maxLength={200} name="title" required type="text" />
            </label>
            <label className="field">
              <span className="field__label">Text</span>
              <textarea
                className="input input--area"
                maxLength={20000}
                name="body"
                required
                rows={6}
              />
            </label>
            <SubmitButton pendingLabel="Adding…">Add reading</SubmitButton>
          </form>
          </details>
          </div>
        </details>
      )}
    </>
  );
}
