import { ContentSaveForm } from "./content-save-form";
import Link from "next/link";

import { ModulePicker } from "@/features/modules/components/module-picker";
import { addMocksSectionAction } from "@/features/modules/actions/attachment-actions";
import { isMocksSection, type AttachedModule } from "@/features/modules/attachments";
import type { ModuleListPage } from "@/features/modules/queries/list-modules";
import { UploadForm } from "@/features/documents/components/upload-form";
import { VideoUploadForm } from "@/features/video/components/video-upload-form";
import { Panel, WorkPopup, SubmitButton, openPanelHref } from "@/shared/ui";

import { addItemAction, addSectionAction } from "../actions/curriculum-builder";
import { curriculumMessages, type CurriculumMessage } from "../curriculum";
import type { CurriculumSection } from "../queries/get-curriculum";
import type { PickerPage } from "../queries/list-picker";
import { Hidden, RefSelect } from "./curriculum-builder";
import { SectionField } from "./section-field";

// The panels of the admin course page. Each opens from `?panel=<name>` (see
// `docs/design/v9-patterns.md`). Saves update the course without closing it.

interface CurriculumPanelsProps {
  attached: Map<number, AttachedModule[]>;
  // The `?section=` the attach panel was opened for, if valid.
  attachSection: number | null;
  courseId: number;
  current: string | undefined;
  documents: PickerPage;
  // The builder's message, shown inside the panel it belongs to.
  message: CurriculumMessage | null;
  mocks: PickerPage;
  modulePicker: ModuleListPage;
  moduleSearch: string;
  sections: CurriculumSection[];
  videos: PickerPage;
}

// The parameters these panels own, dropped from the URL when one closes.
const drop = ["curriculum", "section", "mq", "mpage", "documentsPage", "mocksPage", "videosPage"];

function Problem({ message }: { message: CurriculumMessage | null }) {
  const entry = message ? curriculumMessages[message] : null;
  return entry?.error ? (
    <p className="notice notice--error" role="alert">
      {entry.text}
    </p>
  ) : null;
}

function Pager({ courseId, name, page, pages, panel }: { courseId: number; name: keyof Pages; page: PickerPage; pages: Pages; panel: "add-item" | "add-test" }) {
  if (page.pageCount <= 1) return null;
  const href = (target: number) =>
    openPanelHref(`/admin/courses/${courseId}`, new URLSearchParams(Object.entries({ ...pages, [name]: target }).map(([key, value]) => [key, String(value)])), panel);
  return (
    <p className="muted">
      Page {page.page} of {page.pageCount}
      {page.page > 1 ? (
        <>
          {" · "}
          <Link href={href(page.page - 1)} scroll={false}>
            Previous
          </Link>
        </>
      ) : null}
      {page.page < page.pageCount ? (
        <>
          {" · "}
          <Link href={href(page.page + 1)} scroll={false}>
            Next
          </Link>
        </>
      ) : null}
    </p>
  );
}

type Pages = { documentsPage: number; mocksPage: number; videosPage: number };

export function CurriculumPanels({
  attached,
  attachSection,
  courseId,
  current,
  documents,
  message,
  mocks,
  modulePicker,
  moduleSearch,
  sections,
  videos,
}: CurriculumPanelsProps) {
  // Videos, documents and readings go in subjects; the full-mocks section
  // takes tests only (a database trigger enforces it).
  const subjects = sections.filter((section) => !isMocksSection(section));
  const mocksSection = sections.find(isMocksSection) ?? null;
  const programme = { courseId, sections: subjects.map((section) => ({ id: section.id, title: section.title })) };
  const pages: Pages = { documentsPage: documents.page, mocksPage: mocks.page, videosPage: videos.page };
  // A mock already on this course is left out of the list, not offered twice.
  const placedMocks = new Set(mocksSection?.items.map((item) => item.refId));
  const freeMocks = { ...mocks, options: mocks.options.filter((option) => !placedMocks.has(option.id)) };
  const refused = message === "item-failed";
  const placed = message === "upload-not-placed";

  return (
    <>
      <Panel current={current} drop={drop} name="add-subject" title="Add a subject">
        <ContentSaveForm action={addSectionAction} messages={curriculumMessages} className="stack-form">
          <Problem message={message} />
          <Hidden fields={{ courseId }} />
          <label className="field">
            <span className="field__label">Subject title</span>
            <input className="input" maxLength={200} name="title" required type="text" />
          </label>
          <SubmitButton pendingLabel="Adding…">Add subject</SubmitButton>
        </ContentSaveForm>
      </Panel>

      <Panel current={current} drop={drop} name="attach-module" title="Attach a module">
        <ModulePicker
          attached={attached}
          courseId={courseId}
          pages={pages}
          picker={modulePicker}
          search={moduleSearch}
          section={subjects.some((subject) => subject.id === attachSection) ? attachSection : null}
          subjects={programme.sections}
        />
        <Problem message={message} />
      </Panel>

      <Panel current={current} drop={drop} name="add-test" title="Add a test">
        {mocksSection === null ? (
          <ContentSaveForm action={addMocksSectionAction} messages={curriculumMessages} className="stack-form">
            <Problem message={message} />
            <p className="muted">This course has no Full mocks section yet. Add it here, then place tests in it.</p>
            <Hidden fields={{ courseId }} />
            <SubmitButton pendingLabel="Adding…">Add Full mocks section</SubmitButton>
          </ContentSaveForm>
        ) : (
          <ContentSaveForm action={addItemAction} messages={curriculumMessages} className="stack-form">
            <Problem message={message} />
            <Hidden fields={{ courseId, sectionId: mocksSection.id, type: "test" }} />
            {mocks.options.length === 0 ? (
              <div className="stack-form">
                <p className="muted">No mocks built yet. Build one in Mock tests, then add it here.</p>
                <Link className="button button--secondary button--compact" href="/admin/mocks?panel=new-mock">
                  Build a mock
                </Link>
              </div>
            ) : freeMocks.options.length === 0 ? (
              <p className="muted">{mocks.pageCount > 1 ? "Every mock on this page" : "Every mock"} is already in this course.</p>
            ) : (
              <RefSelect label="Mock" page={freeMocks} />
            )}
            <Pager courseId={courseId} name="mocksPage" page={mocks} pages={pages} panel="add-test" />
            {freeMocks.options.length === 0 ? null : <SubmitButton pendingLabel="Adding…">Add test</SubmitButton>}
          </ContentSaveForm>
        )}
      </Panel>

      <WorkPopup current={current} drop={drop} name="add-item" title="Add an item">
        <div className="stack-form">
          <p className="muted">Added at the end of the subject you choose. Reorder anytime.</p>
          <Problem message={message} />

          {subjects.length === 0 ? (
            <p className="panel-empty">Add a subject first: videos, documents and readings go in a subject.</p>
          ) : (
            <>
              <details className="admin-sub" open={placed || videos.page > 1 || refused}>
                <summary>Video</summary>
                <div className="stack-form">
                  <ContentSaveForm action={addItemAction} messages={curriculumMessages} className="stack-form">
                    <Hidden fields={{ courseId, type: "video" }} />
                    <SectionField sections={subjects} />
                    {videos.options.length === 0 ? (
                      <p className="muted">No videos in the library yet. Upload one below.</p>
                    ) : (
                      <RefSelect label="Video from the library" page={videos} />
                    )}
                    <Pager courseId={courseId} name="videosPage" page={videos} pages={pages} panel="add-item" />
                    {videos.options.length === 0 ? null : <SubmitButton pendingLabel="Adding…">Add video</SubmitButton>}
                  </ContentSaveForm>
                  <p className="muted">Or upload a new video: it goes to the Videos library and into the chosen section.</p>
                  <VideoUploadForm programme={programme} />
                </div>
              </details>

              <details className="admin-sub" open={placed || documents.page > 1 || refused}>
                <summary>Document</summary>
                <div className="stack-form">
                  <ContentSaveForm action={addItemAction} messages={curriculumMessages} className="stack-form">
                    <Hidden fields={{ courseId, type: "document" }} />
                    <SectionField sections={subjects} />
                    {documents.options.length === 0 ? (
                      <p className="muted">No documents in the library yet. Upload one below.</p>
                    ) : (
                      <RefSelect label="Document from the library" page={documents} />
                    )}
                    <Pager courseId={courseId} name="documentsPage" page={documents} pages={pages} panel="add-item" />
                    {documents.options.length === 0 ? null : <SubmitButton pendingLabel="Adding…">Add document</SubmitButton>}
                  </ContentSaveForm>
                  <p className="muted">Or upload a new PDF: it goes to the Documents library and into the chosen section.</p>
                  <UploadForm folders={[]} programme={programme} />
                </div>
              </details>

              <details className="admin-sub" open={refused}>
                <summary>Reading</summary>
                <ContentSaveForm action={addItemAction} messages={curriculumMessages} className="stack-form">
                  <Hidden fields={{ courseId, type: "text" }} />
                  <SectionField sections={subjects} />
                  <label className="field">
                    <span className="field__label">Title</span>
                    <input className="input" maxLength={200} name="title" required type="text" />
                  </label>
                  <label className="field">
                    <span className="field__label">Text</span>
                    <textarea className="input input--area" maxLength={20000} name="body" required rows={6} />
                  </label>
                  <SubmitButton pendingLabel="Adding…">Add reading</SubmitButton>
                </ContentSaveForm>
              </details>
            </>
          )}
        </div>
      </WorkPopup>
    </>
  );
}
