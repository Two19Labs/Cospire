import type { Metadata } from "next";

import { parsePage } from "@/features/ars-report/list-params";
import { requireRole } from "@/features/auth/guards";
import { PracticeProgressScreen, practiceProgressTitle } from "@/features/test-engine/components/practice-progress-screen";
import { listPracticeProgress } from "@/features/test-engine/queries/practice-progress";

export const metadata: Metadata = { title: practiceProgressTitle };

export default async function MentorPracticePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const profile = await requireRole("mentor");
  const progress = await listPracticeProgress(parsePage((await searchParams).page));
  return <PracticeProgressScreen back={{ href: "/mentor/students", label: "My students" }} path="/mentor/students/practice" profile={profile} progress={progress} />;
}
