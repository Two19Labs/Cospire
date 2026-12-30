// An import's unfinished work, kept in this browser so a reload or a closed tab
// does not lose it (owner, 2026-12-30). Pure: the storage is passed in.
//
// Only what the admin can change is kept. The paper's text, the bank's matches
// and picture links come from the server again on every open: signed links
// expire, so none is ever stored.

import type { PaperData, PaperItem } from "./paper-import";

export type PaperMode = "bank" | "mock" | "topic";

export type DraftStorage = Pick<Storage, "getItem" | "key" | "length" | "removeItem" | "setItem">;

type SavedItem = Pick<PaperItem, "checked" | "decision" | "id" | "parsed" | "pictureChecked" | "position" | "seen" | "skipped">;

export interface PaperDraft {
  version: 1;
  userId: string;
  batchId: string;
  savedAt: number;
  mode: PaperMode;
  step: string;
  // The question the admin is on; a negative number is an unplaced picture.
  question?: number;
  items: SavedItem[];
  newSections: string[];
  settings: PaperData["settings"];
  figures?: PaperData["figures"];
  filled?: PaperData["filled"];
  keptTopics?: string[];
}

const prefix = "cospire.paper:";
export const draftLifetime = 30 * 24 * 60 * 60 * 1000;

export const draftKey = (userId: string, batchId: string) => `${prefix}${userId}:${batchId}`;

export function makeDraft(
  data: PaperData,
  place: { userId: string; mode: PaperMode; step: string; question?: number },
  now: number,
): PaperDraft {
  return {
    version: 1,
    ...place,
    batchId: data.batchId,
    savedAt: now,
    items: data.items.map(({ checked, decision, id, parsed, pictureChecked, position, seen, skipped }) => ({
      checked, decision, id, parsed, pictureChecked, position, seen, skipped,
    })),
    newSections: data.newSections,
    settings: data.settings,
    figures: data.figures,
    filled: data.filled,
    keptTopics: data.keptTopics,
  };
}

// False when the browser would not keep it: storage full or blocked.
export function writeDraft(storage: DraftStorage | null, draft: PaperDraft): boolean {
  if (!storage) return false;
  try {
    storage.setItem(draftKey(draft.userId, draft.batchId), JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const isList = Array.isArray;

function isSavedItem(value: unknown): boolean {
  if (!isObject(value) || typeof value.id !== "number" || typeof value.position !== "number") return false;
  const parsed = value.parsed;
  if (parsed === null) return true;
  return isObject(parsed) && typeof parsed.body === "string" && typeof parsed.sectionName === "string"
    && [parsed.options, parsed.correctOptions, parsed.accepted, parsed.images, parsed.notes, parsed.figures].every(isList);
}

function isDraft(value: unknown): value is PaperDraft {
  if (!isObject(value) || value.version !== 1) return false;
  const { figures, filled, items, newSections, settings } = value;
  return typeof value.userId === "string" && typeof value.batchId === "string" && typeof value.savedAt === "number"
    && typeof value.step === "string" && isList(items) && items.every(isSavedItem) && isList(newSections)
    && isObject(settings) && typeof settings.title === "string" && isObject(settings.sectionMinutes)
    && (filled === undefined || isObject(filled))
    && (value.keptTopics === undefined || isList(value.keptTopics))
    && (figures === undefined || (isObject(figures) && isObject(figures.paths) && isList(figures.unplaced) && isList(figures.dismissed)));
}

function parseDraft(text: string | null, now: number): PaperDraft | null {
  if (!text) return null;
  try {
    const value: unknown = JSON.parse(text);
    return isDraft(value) && now - value.savedAt <= draftLifetime ? value : null;
  } catch {
    return null;
  }
}

export function clearDraft(storage: DraftStorage | null, userId: string, batchId: string): void {
  try {
    storage?.removeItem(draftKey(userId, batchId));
  } catch {
    // Blocked storage holds nothing to clear.
  }
}

// Saved work for this user and import, or null. Anything unusable is dropped.
export function readDraft(storage: DraftStorage | null, userId: string, batchId: string, now: number): PaperDraft | null {
  try {
    const text = storage?.getItem(draftKey(userId, batchId)) ?? null;
    const draft = parseDraft(text, now);
    if (draft && draft.userId === userId && draft.batchId === batchId) return draft;
    if (text !== null) clearDraft(storage, userId, batchId);
    return null;
  } catch {
    return null;
  }
}

// Drops every import's saved work that is over 30 days old or unreadable.
export function pruneDrafts(storage: DraftStorage | null, now: number): void {
  if (!storage) return;
  try {
    const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index));
    for (const key of keys) {
      if (key?.startsWith(prefix) && !parseDraft(storage.getItem(key), now)) storage.removeItem(key);
    }
  } catch {
    // Blocked storage: nothing to tidy.
  }
}

// The server's paper with the saved work on it. A question the server has since
// approved or rejected stays as the server has it, and a removed one stays gone.
// Null when the saved questions are not the server's questions.
export function mergeDraft(
  server: PaperData,
  draft: PaperDraft,
  mode: PaperMode,
): { data: PaperData; step?: string } | null {
  if (draft.batchId !== server.batchId) return null;
  const saved = new Map(draft.items.map((item) => [item.id, item]));
  const pending = server.items.filter((item) => item.status === "pending_review");
  if (!pending.every((item) => saved.get(item.id)?.position === item.position)) return null;

  // Settings and the step belong to one kind of import.
  const sameMode = draft.mode === mode;
  const positions = new Set(server.items.map((item) => item.position));
  const items = server.items.map((item) => {
    if (item.status !== "pending_review") return item;
    const merged = { ...item, ...saved.get(item.id) };
    const parent = merged.parsed?.parentPosition;
    // Put into a set the server no longer has: back on its own, or no list shows it.
    return merged.parsed && parent != null && !positions.has(parent) ? { ...merged, parsed: { ...merged.parsed, parentPosition: null } } : merged;
  });
  return {
    data: {
      ...server,
      items,
      newSections: draft.newSections,
      settings: sameMode ? { ...server.settings, ...draft.settings } : server.settings,
      figures: draft.figures ?? server.figures,
      // Saved items replace the server's, so only the saved record fits them.
      filled: draft.filled,
      keptTopics: draft.keptTopics,
      focus: draft.question,
    },
    step: sameMode ? draft.step : undefined,
  };
}

export function picturePaths(data: PaperData): string[] {
  const attached = data.items.flatMap((item) =>
    item.status === "pending_review" ? [...(item.parsed?.images ?? []), ...(item.parsed?.solutionImages ?? [])] : [],
  );
  return [...new Set([...attached, ...Object.values(data.figures?.paths ?? {})])];
}

// Takes out pictures the server no longer has, so none is approved as a dead link.
export function dropPictures(data: PaperData, gone: ReadonlySet<string>): PaperData {
  if (gone.size === 0) return data;
  const keep = (paths: string[] | undefined) => (paths ?? []).filter((path) => !gone.has(path));
  return {
    ...data,
    items: data.items.map((item) =>
      item.parsed && item.status === "pending_review"
        ? { ...item, parsed: { ...item.parsed, images: keep(item.parsed.images), solutionImages: keep(item.parsed.solutionImages) } }
        : item,
    ),
    figures: data.figures && {
      ...data.figures,
      paths: Object.fromEntries(Object.entries(data.figures.paths).filter(([, path]) => !gone.has(path))),
    },
  };
}
