"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";
import type { ActionState } from "@/shared/ui/action-state";
import { normaliseTitle } from "@/shared/utils/normalise-title";

import { describeFolderRejection, validateNewDocument } from "../document-input";
import { folderInOtherCapitals } from "../folders";
import { buildDocumentsHref, parseDocumentId } from "../list-params";
import { listFolders } from "../queries/list-documents";

// Every write here runs as the signed-in admin, so the database rules on
// `document_folders` and `documents` decide what may change.

function folderName(raw: FormDataEntryValue | null): string | null {
  const name = typeof raw === "string" ? normaliseTitle(raw) : "";
  return name && !describeFolderRejection(name) ? name : null;
}

// The upload form's list, for the screens that do not pass one in.
export async function listFoldersAction(): Promise<string[]> {
  await requireRole("admin");
  return listFolders();
}

export async function createFolderAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const admin = await requireRole("admin");
  const name = folderName(formData.get("name"));
  if (!name) return { error: "folder-name" };

  const folders = await listFolders();
  if (folders.includes(name) || folderInOtherCapitals(name, folders)) return { error: "folder-exists" };

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("document_folders").insert({ name, org_id: admin.orgId });
  if (error) return { error: error.code === "23505" ? "folder-exists" : "save-failed" };

  revalidatePath("/admin/documents");
  redirect(buildDocumentsHref({ folder: name, notice: "folder-created", page: 1, search: "" }));
}

export async function renameFolderAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const from = folderName(formData.get("from"));
  const name = folderName(formData.get("name"));
  if (!from) return { error: "invalid-request" };
  if (!name) return { error: "folder-name" };

  const folders = await listFolders();
  if ((name !== from && folders.includes(name)) || folderInOtherCapitals(name, folders, from)) {
    return { error: "folder-exists" };
  }

  // The name first: the database refuses one that is taken, and then no document
  // has moved. If the documents then fail, the name goes back.
  const supabase = await createServerSupabaseClient();
  const renamed = await supabase.from("document_folders").update({ name }).eq("name", from);
  if (renamed.error) return { error: renamed.error.code === "23505" ? "folder-exists" : "save-failed" };
  const moved = await supabase.from("documents").update({ folder: name }).eq("folder", from);
  if (moved.error) {
    await supabase.from("document_folders").update({ name: from }).eq("name", name);
    return { error: "save-failed" };
  }

  revalidatePath("/admin/documents");
  redirect(buildDocumentsHref({ folder: name, notice: "folder-renamed", page: 1, search: "" }));
}

// An empty folder only: the documents in one are never touched.
export async function deleteFolderAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const name = folderName(formData.get("name"));
  if (!name) return { error: "invalid-request" };

  const supabase = await createServerSupabaseClient();
  const inside = await supabase.from("documents").select("id", { count: "exact", head: true }).eq("folder", name);
  if (inside.error) return { error: "save-failed" };
  if (inside.count) return { error: "folder-not-empty" };
  const { error } = await supabase.from("document_folders").delete().eq("name", name);
  if (error) return { error: "save-failed" };

  revalidatePath("/admin/documents");
  redirect(buildDocumentsHref({ notice: "folder-deleted", page: 1, search: "" }));
}

// Title and folder, from the document's own page.
export async function updateDocumentAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const admin = await requireRole("admin");
  const rawId = formData.get("documentId");
  const documentId = parseDocumentId(typeof rawId === "string" ? rawId : undefined);
  if (documentId === null) return { error: "invalid-request" };

  const choice = formData.get("folder");
  const newFolder = formData.get("newFolder");
  // The new-name box is only there when "New folder..." is chosen.
  if (newFolder !== null && !folderName(newFolder)) return { error: "folder-name" };
  const { errors, value } = validateNewDocument({
    folder: newFolder ?? choice,
    title: formData.get("title"),
  });
  if (!value) return { error: errors.title ? "title-invalid" : "folder-name" };
  if (value.folder && folderInOtherCapitals(value.folder, await listFolders())) return { error: "folder-exists" };

  const supabase = await createServerSupabaseClient();
  // Its old folder is kept by name first, or moving the last document out would
  // make the folder vanish.
  const before = await supabase.from("documents").select("folder").eq("id", documentId).maybeSingle();
  if (before.data?.folder && before.data.folder !== value.folder) {
    const kept = await supabase.from("document_folders").insert({ name: before.data.folder, org_id: admin.orgId });
    if (kept.error && kept.error.code !== "23505") return { error: "save-failed" };
  }
  // Counting rows: a write the rules filter out reports no error.
  const { data, error } = await supabase.from("documents").update(value).eq("id", documentId).select("id");
  if (error || data.length !== 1) return { error: "save-failed" };

  revalidatePath("/admin/documents");
  revalidatePath(`/admin/documents/${documentId}`);
  return { notice: "saved" };
}
