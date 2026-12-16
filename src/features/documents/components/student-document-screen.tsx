import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { markTextReadAction } from "@/features/curriculum/actions/record-progress";
import { ItemCrumbs } from "@/features/curriculum/components/student-programme";
import { ItemOutline, NextItemButton, type OutlineItem } from "@/features/student/components/item-outline";
import { SubmitButton } from "@/shared/ui";

import type { DocumentView } from "../queries/get-document-view";
import { DocumentFullscreenButton, DocumentViewer } from "./document-viewer";

// One document (v9 "s-doc"): back to the library, the title with its folder
// beneath it, the Full screen control in the page header, and the protected
// canvas viewer. The viewer and its watermark are untouched; only the page
// around them changed.
export function StudentDocumentScreen({ profile, view }: { profile: Profile; view: DocumentView }) {
  const { document, fileUrl, watermark } = view;

  return (
    <RoleShell
      actions={<DocumentFullscreenButton className="button--compact" targetId={documentViewerId} />}
      back={{ href: "/student/documents", label: "Documents" }}
      description={
        <span className="meta">
          <span>
            <Icon name="book" />
            {document.folder || "Unfiled"}
          </span>
        </span>
      }
      profile={profile}
      title={document.title}
    >
      <div className="card">
        <DocumentViewer fileUrl={fileUrl} rootId={documentViewerId} showToolbar={false} watermark={watermark} />
      </div>
    </RoleShell>
  );
}

const documentViewerId = "item-document-viewer";

// A document item inside a programme (v9 "s-pdf"): breadcrumbs, the document
// inline in its protected viewer, "Mark as done", the next item, and the
// module's outline beside it. The viewer and its watermark are the same ones
// the document library uses; only the page around them changed.
export function StudentDocumentItemScreen({
  complete,
  courseId,
  done,
  itemId,
  moduleId,
  moduleTitle,
  outline,
  profile,
  programmeTitle,
  view,
}: {
  complete: Set<number>;
  courseId: number;
  done: boolean;
  itemId: number;
  moduleId: number | null;
  moduleTitle: string | null;
  outline: OutlineItem[];
  profile: Profile;
  programmeTitle: string;
  view: DocumentView;
}) {
  return (
    <RoleShell
      actions={<DocumentFullscreenButton className="button--compact" targetId={documentViewerId} />}
      description={
        <span className="meta">
          <span>
            <Icon name="file" />
            Document
          </span>
        </span>
      }
      eyebrow={<ItemCrumbs courseId={courseId} moduleId={moduleId} moduleTitle={moduleTitle} programmeTitle={programmeTitle} />}
      profile={profile}
      title={view.document.title}
    >
      <div className="side">
        <div>
          <DocumentViewer fileUrl={view.fileUrl} rootId={documentViewerId} showToolbar={false} watermark={view.watermark} />
          <div className="item-foot item-foot--bare">
            {done ? (
              <span className="pill moss">
                <Icon name="check" /> Marked as done
              </span>
            ) : (
              <form action={markTextReadAction}>
                <input name="courseId" type="hidden" value={courseId} />
                <input name="itemId" type="hidden" value={itemId} />
                {moduleId === null ? null : <input name="moduleId" type="hidden" value={moduleId} />}
                <SubmitButton pendingLabel="Saving…">Mark as done</SubmitButton>
              </form>
            )}
            <NextItemButton courseId={courseId} currentId={itemId} items={outline} moduleId={moduleId} />
          </div>
        </div>
        <ItemOutline complete={complete} courseId={courseId} currentId={itemId} heading={moduleTitle ?? programmeTitle} items={outline} moduleId={moduleId} />
      </div>
    </RoleShell>
  );
}
