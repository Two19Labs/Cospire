import type { Metadata } from "next";

import { requireRole } from "@/features/auth/guards";
import { DocumentsScreen } from "@/features/documents/components/documents-screen";
import {
  parseDocumentListError,
  parsePageNumber,
} from "@/features/documents/list-params";
import {
  listDocuments,
  listFolders,
} from "@/features/documents/queries/list-documents";
import { firstParam } from "@/shared/ui";

export const metadata: Metadata = { title: "Documents" };

export default async function AdminDocumentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("admin");
  const params = await searchParams;

  const search = firstParam(params.q) ?? "";
  const folder = firstParam(params.folder) ?? "";
  const page = parsePageNumber(firstParam(params.page));
  const error = parseDocumentListError(firstParam(params.error));
  const view = firstParam(params.view);

  const [documents, folders] = await Promise.all([
    listDocuments({ folder, page, search }),
    listFolders(),
  ]);

  return (
    <DocumentsScreen
      documents={documents}
      error={error}
      folder={folder}
      folders={folders}
      panel={firstParam(params.panel) ?? (view === "add" ? "upload-document" : undefined)}
      profile={profile}
      search={search}
    />
  );
}
