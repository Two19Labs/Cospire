// Pure rules for the video library, kept out of the `server-only` modules so a
// unit test can reach them.

export const videosPageSize = 25;

export const videoStatusLabels = {
  pre_upload: "Waiting for upload",
  processing: "Processing",
  ready: "Ready",
} as const;

// VdoCipher documents three states and none of them is a failure (checked
// 2026-12-30: docs/server/upload/status), so a video that is stuck shows only as
// one that never becomes ready. Anything not ready is therefore still processing.
export function isProcessingVideoStatus(status: string): boolean {
  return status !== "ready";
}

// ponytail: age since the row was made, not since the file arrived. Three hours
// is far past a normal encode; an old upload added by its id may show it early.
const slowAfterMs = 3 * 60 * 60 * 1000;

export function isSlowVideo(row: { createdAt: string; status: string }, now: number): boolean {
  return isProcessingVideoStatus(row.status) && now - Date.parse(row.createdAt) > slowAfterMs;
}

export const processingNote = "Processing. This usually takes a few minutes. You can leave this page.";
export const waitingNote = "The file has not arrived yet.";
export const slowNote = "This is taking longer than usual, so the upload probably did not finish. Upload the file again and delete this one.";

// The readable form of a video's identity, the same shape as a question ID:
// at least four digits, never truncated when the id grows longer.
export function formatVideoId(id: number): string {
  return `V${String(id).padStart(4, "0")}`;
}

// "V0036", "v36" and "36" all name video 36. A bare number is accepted because
// the library search is a lookup, unlike a question reference inside a mock.
export function parseVideoIdRef(raw: unknown): number | null {
  if (typeof raw !== "string") return null;
  const match = /^(?:v[\s-]?)?0*([0-9]{1,18})$/i.exec(raw.trim());
  if (!match) return null;
  const id = Number.parseInt(match[1], 10);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

// Outcomes carried back on `?notice=`, a closed set so a URL can never put
// arbitrary text on the page.
export const videoMessages = {
  added: { error: false, text: "Video added to the library." },
  "add-failed": { error: true, text: "That video could not be added. Check the id; it may already be in the library." },
  "bad-id": { error: true, text: "A VdoCipher video id is 32 letters and digits, from the VdoCipher dashboard." },
  "not-found": { error: true, text: "VdoCipher does not know that video id, or the API secret is not set." },
  refreshed: { error: false, text: "Status refreshed from VdoCipher." },
  "refresh-failed": { error: true, text: "VdoCipher could not be reached. Nothing changed." },
  "upload-ready": { error: false, text: processingNote },
} as const;

export type VideoMessage = keyof typeof videoMessages;

export function parseVideoMessage(raw: unknown): VideoMessage | null {
  return typeof raw === "string" && Object.hasOwn(videoMessages, raw) ? (raw as VideoMessage) : null;
}

// "00:07:05" from 425, or "—" before VdoCipher has reported a length.
export function formatDuration(seconds: number | null): string {
  if (seconds === null) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const two = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

// A video counts as watched 45 seconds before the end (Client, 2026-11-23): the
// closing seconds are credits. A video of 90 seconds or less keeps 90% (the
// owner's rule; minus 45 s is not sensible that short).
export const watchedBeforeEndSeconds = 45;

export function isWatched(positionSeconds: number, durationSeconds: number): boolean {
  return durationSeconds <= 2 * watchedBeforeEndSeconds
    ? positionSeconds >= durationSeconds * 0.9
    : positionSeconds >= durationSeconds - watchedBeforeEndSeconds;
}

// The next item_progress values from a reported position. Percent never goes
// down, so rewatching the opening does not undo progress, and completion is
// one-way, as for documents and readings. `duration` is the stored length,
// never the browser's.
export function planVideoProgress(
  existing: { completed: boolean; percent: number } | null,
  positionSeconds: number,
  durationSeconds: number | null,
): { completed: boolean; lastPosition: number; percent: number } {
  const position = Math.max(0, Math.floor(positionSeconds));
  const lastPosition = durationSeconds ? Math.min(position, durationSeconds) : position;
  const reported = durationSeconds ? Math.min(100, Math.floor((lastPosition / durationSeconds) * 100)) : 0;
  const percent = Math.max(existing?.percent ?? 0, reported);
  const watched = durationSeconds ? isWatched(lastPosition, durationSeconds) : false;
  return { completed: existing?.completed === true || watched, lastPosition, percent };
}
