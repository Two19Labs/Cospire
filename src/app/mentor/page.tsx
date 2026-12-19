import type { Metadata } from "next";

import { requireRole } from "@/features/auth/guards";
import { InboxScreen } from "@/features/mentor/components/inbox-screen";
import { filterInbox, parseKind, pickItem } from "@/features/mentor/inbox";
import { loadInbox } from "@/features/mentor/queries/inbox";

export const metadata: Metadata = { title: "Inbox" };

const text = (value: string | string[] | undefined) => (typeof value === "string" ? value : undefined);

export default async function MentorPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("mentor");
  const query = await searchParams;
  const all = await loadInbox();
  // A filter that has emptied (the last submission was just reviewed) falls back to everything.
  const kind = parseKind(query.kind);
  const filtered = filterInbox(all, kind);
  const shown = filtered.length ? filtered : all;
  return (
    <InboxScreen
      all={all}
      kind={filtered.length ? kind : null}
      panel={text(query.panel)}
      profile={profile}
      selected={pickItem(shown, query.item)}
      shown={shown}
    />
  );
}
