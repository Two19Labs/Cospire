// When a mock opens. An admin types India time, and everybody reads India time.
// India has no clock changes, so a fixed offset is exact, and unlike a
// time-zone lookup it cannot fall back to the server's UTC.
const indiaOffsetMs = 5.5 * 60 * 60 * 1000;
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// A `datetime-local` value: null when empty, undefined when it is no real time.
export function parseOpening(raw: unknown): string | null | undefined {
  if (typeof raw !== "string" || raw.trim() === "") return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) return undefined;
  const parsed = new Date(`${raw}:00+05:30`);
  // A day that does not exist (31 Feb) rolls over or fails; both are refused.
  if (Number.isNaN(parsed.getTime()) || openingInput(parsed.toISOString()) !== raw) return undefined;
  return parsed.toISOString();
}

export function openingInput(opensAt: string | null): string {
  return opensAt ? new Date(Date.parse(opensAt) + indiaOffsetMs).toISOString().slice(0, 16) : "";
}

// "5 Jan", with the time unless it is midnight and the year unless it is this one.
export function openingLabel(opensAt: string, now = new Date()): string {
  const at = new Date(Date.parse(opensAt) + indiaOffsetMs);
  const year = at.getUTCFullYear();
  const thisYear = new Date(now.getTime() + indiaOffsetMs).getUTCFullYear();
  const day = `${at.getUTCDate()} ${months[at.getUTCMonth()]}${year === thisYear ? "" : ` ${year}`}`;
  const hour = at.getUTCHours();
  const minute = at.getUTCMinutes();
  if (hour === 0 && minute === 0) return day;
  return `${day}, ${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "am" : "pm"}`;
}

export function notOpenYet(opensAt: string | null, now = new Date()): opensAt is string {
  return opensAt !== null && Date.parse(opensAt) > now.getTime();
}
