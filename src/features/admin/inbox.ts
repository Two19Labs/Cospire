// The admin Inbox (v9 `a-inbox`): what needs the admin's attention, built from
// rows the platform already stores. Pure, so the merge, the selection rule and
// the already-in-the-bank check are unit tested (`inbox.test.ts`); the reads are
// in `queries/inbox.ts`.

export type InboxDetail =
  | { batchId: string; approved: number; kind: "import"; pending: number; rejected: number; sourceRef: string | null }
  | { comment: string; id: number; kind: "ticket" | "mistake"; page: string; reporterEmail: string; reporterName: string }
  | { flag: "concurrent_sessions" | "several_locations"; ips: string[]; kind: "flag"; sessionCount: number; userEmail: string; userName: string }
  | { id: number; kind: "cleanup"; lastError: string | null; resourceType: "document" | "video" }
  | { allowed: number; courseTitle: string | null; id: number; kind: "attempt"; mockTitle: string; studentEmail: string; studentName: string }
  | { attemptId: number; kind: "essay"; mockTitle: string; studentName: string }
  | { body: string; kind: "unsolved"; questionId: number; students: number };

export interface InboxItem {
  // ISO time the item arose; the list is ordered by it, newest first.
  at: string;
  detail: InboxDetail;
  // Address-safe and unique: this is what `?item=` carries.
  key: string;
  subtitle: string;
  title: string;
}

// Rows that need the admin's action come before account flags and questions
// nobody got right, which are only worth a look. Newest first within each group; equal times keep their given
// order, so the result is stable between renders.
export function sortInbox(items: InboxItem[]): InboxItem[] {
  return items
    .map((item, index) => ({ index, item, later: item.detail.kind === "flag" || item.detail.kind === "unsolved" ? 1 : 0, time: Date.parse(item.at) || 0 }))
    .sort((a, b) => a.later - b.later || b.time - a.time || a.index - b.index)
    .map(({ item }) => item);
}

// Whether every waiting question was already approved, exactly as staged, from
// another import.
export function allInBank(waiting: unknown[], approved: unknown[]): boolean {
  const known = new Set(approved.map((question) => JSON.stringify(question)));
  return waiting.length > 0 && waiting.every((question) => question !== null && known.has(JSON.stringify(question)));
}

// What the Inbox says when a waiting import's questions are all in the bank.
export function alreadyInBankNote(pending: number): string {
  return pending === 1 ? "This question is already in the bank." : `All ${pending} are already in the bank.`;
}

// The selected item: the one `?item=` names, otherwise the first.
export function pickInboxItem(items: InboxItem[], key: unknown): InboxItem | null {
  return items.find((item) => item.key === key) ?? items[0] ?? null;
}

export interface SetupStep {
  done: boolean;
  href: string;
  label: string;
}

// The empty system's next steps, in the order they unblock one another: you
// cannot build a mock without questions or grant what is not yet built. Which
// steps are done is just whether the thing exists.
export function setupSteps(totals: { courses: number; grants: number; mocks: number; questions: number; students: number }): SetupStep[] {
  return [
    { done: totals.questions > 0, href: "/admin/questions?panel=import", label: "Import your questions" },
    { done: totals.mocks > 0, href: "/admin/mocks/new", label: "Build a mock test" },
    { done: totals.courses > 0, href: "/admin/courses", label: "Create a course" },
    { done: totals.students > 0, href: "/admin/users?panel=add-user", label: "Add your students" },
    { done: totals.grants > 0, href: "/admin/courses", label: "Give students access" },
  ];
}
