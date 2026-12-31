import { normaliseTitle } from "@/shared/utils/normalise-title";

// Validation for everything an admin types about a document.
//
// The bounds here match the check constraints in
// `20260902180054_documents_library_and_storage.sql` exactly. The database is
// the enforcer; this exists so an admin gets a sentence they can act on instead
// of a constraint violation.

export interface NewDocumentFieldErrors {
  folder?: string;
  title?: string;
}

export interface NewDocumentValue {
  folder: string;
  title: string;
}

export interface NewDocumentValidation {
  errors: NewDocumentFieldErrors;
  value: NewDocumentValue | null;
}

export const documentTitleMaxLength = 200;
export const documentFolderMaxLength = 80;

// Folders are a flat label, not a path. Rejecting the separator keeps the
// promise the UI makes, and keeps a folder name from ever looking like the object
// keys in `storage.ts`.
export function describeFolderRejection(folder: string): string | null {
  if (folder.length > documentFolderMaxLength) return `Use at most ${documentFolderMaxLength} characters.`;
  if (/[/\\]/.test(folder)) return "Folder names cannot contain slashes.";
  return null;
}

export function validateNewDocument(input: {
  folder: unknown;
  title: unknown;
}): NewDocumentValidation {
  const errors: NewDocumentFieldErrors = {};

  const title = typeof input.title === "string" ? normaliseTitle(input.title) : "";
  if (!title) {
    errors.title = "Give the document a title.";
  } else if (title.length > documentTitleMaxLength) {
    errors.title = `Use at most ${documentTitleMaxLength} characters.`;
  }

  // A folder is optional. Empty means unfiled, which the library shows as its
  // own group rather than hiding.
  const folder = typeof input.folder === "string" ? normaliseTitle(input.folder) : "";
  const folderError = describeFolderRejection(folder);
  if (folderError) errors.folder = folderError;

  if (Object.keys(errors).length > 0) {
    return { errors, value: null };
  }

  return { errors, value: { folder, title } };
}

// The bucket declares `allowed_mime_types = {application/pdf}`, so Storage
// refuses anything else at upload. This is the same rule stated early, so an
// admin who picks a Word document is told before the bytes are sent rather than
// after.
export const documentMimeType = "application/pdf";

// Matches the bucket's `file_size_limit`, which is also the project-wide cap in
// supabase/config.toml.
export const documentMaxBytes = 52_428_800;

// Any file can be called .pdf, and the browser believes the name. A real one
// says so in its first bytes; readers accept the mark within the first 1024.
export const pdfHeaderBytes = 1024;
export const notPdfMessage = "That file is not a PDF, or it is damaged. Open it on your computer to check, then try again.";

export function startsLikePdf(head: string): boolean {
  return head.slice(0, pdfHeaderBytes).includes("%PDF-");
}

export function describeFileRejection(file: {
  size: number;
  type: string;
}): string | null {
  if (file.type !== documentMimeType) {
    return "Only PDF files can be added to the library.";
  }

  if (file.size <= 0) {
    return "That file is empty.";
  }

  if (file.size > documentMaxBytes) {
    return "That file is larger than the 50 MB limit.";
  }

  return null;
}
