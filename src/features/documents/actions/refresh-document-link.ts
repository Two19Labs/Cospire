"use server";

import { requireProfile } from "@/features/auth/guards";

import { getDocumentView } from "../queries/get-document-view";

// A new link for a viewer whose ten minutes ran out. `getDocumentView` asks the
// database as the signed-in user first and only then signs, with the same life as
// the first link. Null means they may no longer read it.
export async function refreshDocumentLinkAction(documentId: number): Promise<string | null> {
  const viewer = await requireProfile();
  if (!Number.isSafeInteger(documentId) || documentId <= 0) return null;
  const view = await getDocumentView({ documentId, viewer });
  return view?.fileUrl ?? null;
}
