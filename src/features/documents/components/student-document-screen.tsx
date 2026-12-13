import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";

import type { DocumentView } from "../queries/get-document-view";
import { DocumentViewer } from "./document-viewer";

// One document (v9 "s-doc"): back to the library, the title, the folder, and
// the protected canvas viewer. The viewer and its watermark are untouched; only
// the page around them changed.
export function StudentDocumentScreen({ profile, view }: { profile: Profile; view: DocumentView }) {
  const { document, fileUrl, watermark } = view;

  return (
    <RoleShell
      back={{ href: "/student/documents", label: "Documents" }}
      description={document.folder ? document.folder : "Unfiled"}
      profile={profile}
      title={document.title}
    >
      {/*
        Said plainly rather than buried. A watermark that a reader does not
        know is there deters nobody, and deterrence is most of what it is for.
      */}
      <p className="note">This document is marked with your name and the time you opened it.</p>

      <div className="card">
        <DocumentViewer fileUrl={fileUrl} watermark={watermark} />
      </div>
    </RoleShell>
  );
}
