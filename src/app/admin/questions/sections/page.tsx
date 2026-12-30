import type { Metadata } from "next";

import { requireRole } from "@/features/auth/guards";
import { SectionsScreen } from "@/features/question-bank/components/sections-screen";
import { parseId, parseSectionError } from "@/features/question-bank/list-params";
import { listBankTopics, listSections } from "@/features/question-bank/queries/list-sections";

export const metadata: Metadata = { title: "Question sections" };

export default async function QuestionSectionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("admin");
  const params = await searchParams;
  const [sections, topics] = await Promise.all([listSections({ withCounts: true }), listBankTopics()]);

  return (
    <SectionsScreen
      error={parseSectionError(typeof params.error === "string" ? params.error : undefined)}
      open={parseId(params.open)}
      profile={profile}
      sections={sections}
      topics={topics}
    />
  );
}
