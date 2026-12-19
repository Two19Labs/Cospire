// The admin Inbox (v9 `a-inbox`): what needs the admin's attention, built from
// rows the platform already stores, newest first. Pure, so the merge and the
// selection rule are unit tested (`inbox.test.ts`); the reads are in
// `queries/inbox.ts`.

export type InboxDetail =
  | { batchId: string; approved: number; kind: "import"; pending: number; rejected: number; sourceRef: string | null }
  | { comment: string; id: number; kind: "ticket" | "mistake"; page: string; reporterEmail: string; reporterName: string }
  | { flag: "concurrent_sessions" | "several_locations"; ips: string[]; kind: "flag"; sessionCount: number; userEmail: string; userName: string }
  | { id: number; kind: "cleanup"; lastError: string | null; resourceType: "document" | "video" };

export interface InboxItem {
  // ISO time the item arose; the list is ordered by it, newest first.
  at: string;
  detail: InboxDetail;
  // Address-safe and unique: this is what `?item=` carries.
  key: string;
  subtitle: string;
  title: string;
}

// Newest first. Equal times keep their given order, so the result is stable
// between renders.
export function sortInbox(items: InboxItem[]): InboxItem[] {
  return items
    .map((item, index) => ({ index, item, time: Date.parse(item.at) || 0 }))
    .sort((a, b) => b.time - a.time || a.index - b.index)
    .map(({ item }) => item);
}

// The selected item: the one `?item=` names, otherwise the newest.
export function pickInboxItem(items: InboxItem[], key: unknown): InboxItem | null {
  return items.find((item) => item.key === key) ?? items[0] ?? null;
}

// "Good Afternoon", by the hour in India, where the admins are.
export function greeting(now: Date): string {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(now));
  if (hour < 12) return "Good Morning";
  return hour < 17 ? "Good Afternoon" : "Good Evening";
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
