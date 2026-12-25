import { openOriginal, type OriginalDocument } from "./original-document";

// Keeps the PDF of an unfinished import in this browser, so "View original"
// still works after a refresh. It never leaves the computer: on another one the
// admin picks the file again. Only the latest few are kept, and one goes when
// its import is finished or discarded.

const databaseName = "cospire-import-originals";
const storeName = "papers";
const keep = 4;

interface Saved {
  file: Blob;
  savedAt: number;
}

function request<T>(run: (store: IDBObjectStore) => IDBRequest<T>, mode: IDBTransactionMode): Promise<T | null> {
  return new Promise((resolve) => {
    try {
      const opening = indexedDB.open(databaseName, 1);
      opening.onupgradeneeded = () => opening.result.createObjectStore(storeName);
      opening.onerror = () => resolve(null);
      opening.onsuccess = () => {
        const database = opening.result;
        const transaction = database.transaction(storeName, mode);
        const asked = run(transaction.objectStore(storeName));
        transaction.oncomplete = () => {
          database.close();
          resolve(asked.result);
        };
        transaction.onerror = transaction.onabort = () => {
          database.close();
          resolve(null);
        };
      };
    } catch {
      // Private windows can refuse storage: the PDF then lasts until a refresh.
      resolve(null);
    }
  });
}

let open: { batchId: string; document: Promise<OriginalDocument | null> } | null = null;

function show(batchId: string, document: Promise<OriginalDocument | null>) {
  const previous = open;
  open = { batchId, document };
  if (previous) void previous.document.then((old) => old?.close(), () => undefined);
  return document;
}

// The import's PDF, opened once; null when this browser does not have it.
export function originalFor(batchId: string): Promise<OriginalDocument | null> {
  if (open?.batchId === batchId) return open.document;
  return show(
    batchId,
    request<Saved | undefined>((store) => store.get(batchId), "readonly").then((saved) => (saved ? openOriginal(saved.file) : null)),
  );
}

export async function keepOriginal(batchId: string, file: Blob): Promise<void> {
  void show(batchId, openOriginal(file)).catch(() => undefined);
  await request((store) => store.put({ file, savedAt: Date.now() } satisfies Saved, batchId), "readwrite");
  const [keys, saved] = await Promise.all([
    request((store) => store.getAllKeys(), "readonly"),
    request<Saved[]>((store) => store.getAll(), "readonly"),
  ]);
  const old = (keys ?? []).map((key, i) => ({ key, savedAt: saved?.[i]?.savedAt ?? 0 })).sort((a, b) => b.savedAt - a.savedAt).slice(keep);
  for (const { key } of old) await request((store) => store.delete(key), "readwrite");
}

export async function dropOriginal(batchId: string): Promise<void> {
  if (open?.batchId === batchId) {
    void open.document.then((old) => old?.close(), () => undefined);
    open = null;
  }
  await request((store) => store.delete(batchId), "readwrite");
}
