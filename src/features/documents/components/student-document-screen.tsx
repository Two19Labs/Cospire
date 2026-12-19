import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";

import type { DocumentView } from "../queries/get-document-view";
import { DocumentFullscreenButton, DocumentViewer } from "./document-viewer";

const documentViewerId = "item-document-viewer";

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

