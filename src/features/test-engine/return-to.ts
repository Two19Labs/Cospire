// The validated return address carried by a topic test sat inline from the
// student subject study screen. Only a relative path inside /student/programmes/
// is ever accepted, so a crafted query parameter cannot become an open redirect
// on the result screen or after starting an attempt.

const base = "https://cospire.invalid";
const maxLength = 500;

export function safeReturnTo(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  if (raw.length === 0 || raw.length > maxLength) return null;
  // No control characters, whitespace or backslashes: browsers normalise a
  // backslash to a slash in the authority position ("/\evil.example").
  if (/[\u0000-\u001f\u007f\s\\]/.test(raw)) return null;
  if (!raw.startsWith("/student/programmes/")) return null;
  if (raw.startsWith("//")) return null;
  try {
    const url = new URL(raw, base);
    if (url.origin !== base) return null;
    if (!url.pathname.startsWith("/student/programmes/")) return null;
    if (url.pathname === "/student/programmes/") return null;
    if (url.pathname.startsWith("//")) return null;
    return `${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}

// The subject id in a validated return path:
// /student/programmes/<courseId>/subjects/<subjectId>?item=<itemId>.
export function subjectIdFromReturnTo(value: string): number | null {
  const match = /^\/student\/programmes\/\d+\/subjects\/(\d+)(?:[?#]|$)/.exec(value);
  if (!match) return null;
  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

// Appends a query parameter to a local path, keeping any existing query.
export function withQuery(path: string, key: string, value: string): string {
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
}
