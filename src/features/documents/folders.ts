// Folder names. `documents.folder` says where a document is; `document_folders`
// only remembers the names of folders made before anything was put in them.

// The "New folder..." choice. A folder name cannot hold a slash, so it can never
// be mistaken for one.
export const newFolderChoice = "/new";

export function mergeFolders(onDocuments: string[], made: string[]): string[] {
  return [...new Set([...onDocuments, ...made])]
    .filter((name) => name !== "")
    .sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));
}

// A different folder whose name differs only in capitals. An exact match is that
// folder, not a clash; `renaming` is the folder being renamed.
export function folderInOtherCapitals(name: string, folders: string[], renaming?: string): string | null {
  if (folders.includes(name) && name !== renaming) return null;
  const lower = name.toLowerCase();
  return folders.find((folder) => folder !== renaming && folder.toLowerCase() === lower) ?? null;
}
