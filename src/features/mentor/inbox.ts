// The mentor's inbox, as plain data. Pure on purpose: the merge, the filter and
// the link rules live here where a unit test can reach them, and the query
// module only fills the list.
//
// Four kinds of thing wait on a mentor, all read through their own session so
// RLS has already limited them to their assigned students:
//   submission  an ARS round a student handed in, waiting to be marked reviewed
//   outcome     an off-platform round (interview, GD) whose result is not recorded
//   report      a completed ARS process whose readiness report is unwritten or a draft
//   essay       a submitted test with an essay nobody has marked yet

export type InboxKind = "essay" | "outcome" | "report" | "submission";

export const inboxKinds: readonly InboxKind[] = ["submission", "essay", "outcome", "report"];

export const inboxKindLabels: Record<InboxKind, string> = {
  essay: "Essays",
  outcome: "Outcomes",
  report: "Reports",
  submission: "Submissions",
};

interface InboxBase {
  // ISO time the item arrived, null when the platform does not record one.
  at: string | null;
  course: string;
  late: boolean;
  studentId: string;
  studentName: string;
  title: string;
}

export type InboxItem =
  | (InboxBase & { attemptId: number; kind: "essay" })
  | (InboxBase & { attemptNo: number; id: number; kind: "submission" })
  | (InboxBase & { kind: "outcome"; roundId: number })
  | (InboxBase & {
      kind: "report";
      reportId: number | null;
      runId: number;
      templateId: number | null;
      templateName: string | null;
    });

export function itemKey(item: InboxItem): string {
  switch (item.kind) {
    case "essay": return `essay-${item.attemptId}`;
    case "submission": return `submission-${item.id}`;
    case "outcome": return `outcome-${item.studentId}-${item.roundId}`;
    case "report": return `report-${item.runId}`;
  }
}

// Newest first. Items with no date (outcomes: the platform does not record when
// a round was held) go last, in a stable order.
export function mergeInbox(...lists: InboxItem[][]): InboxItem[] {
  return lists.flat().sort((a, b) => {
    const x = a.at ? Date.parse(a.at) : Number.NaN;
    const y = b.at ? Date.parse(b.at) : Number.NaN;
    if (!Number.isNaN(x) && !Number.isNaN(y) && x !== y) return y - x;
    if (!Number.isNaN(x) && Number.isNaN(y)) return -1;
    if (Number.isNaN(x) && !Number.isNaN(y)) return 1;
    return itemKey(a) < itemKey(b) ? -1 : 1;
  });
}

export function parseKind(raw: string | string[] | undefined): InboxKind | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return inboxKinds.find((kind) => kind === value) ?? null;
}

export function filterInbox(items: InboxItem[], kind: InboxKind | null): InboxItem[] {
  return kind ? items.filter((item) => item.kind === kind) : items;
}

export function countByKind(items: InboxItem[]): Record<InboxKind, number> {
  const counts: Record<InboxKind, number> = { essay: 0, outcome: 0, report: 0, submission: 0 };
  for (const item of items) counts[item.kind] += 1;
  return counts;
}

// The chosen item, or the first when `?item=` is missing or stale.
export function pickItem(items: InboxItem[], key: string | string[] | undefined): InboxItem | null {
  const wanted = Array.isArray(key) ? key[0] : key;
  return items.find((item) => itemKey(item) === wanted) ?? items[0] ?? null;
}

// Rebuilt from parsed values only, never from a supplied string.
export function inboxHref({ item, kind }: { item?: InboxItem; kind: InboxKind | null }): string {
  const params = new URLSearchParams();
  if (kind) params.set("kind", kind);
  if (item) params.set("item", itemKey(item));
  const query = params.toString();
  return query ? `/mentor?${query}` : "/mentor";
}
