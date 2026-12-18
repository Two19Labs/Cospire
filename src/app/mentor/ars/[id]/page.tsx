import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { MentorReviewDetail } from "@/features/ars-review/components/mentor-review-detail";
import { getMentorSubmission, parseSubmissionId } from "@/features/ars-review/queries/mentor-submissions";

export const metadata: Metadata = { title: "Review ARS submission" };

export default async function MentorSubmissionPage({ params }: { params: Promise<{ id: string }> }) {
  const profile = await requireRole("mentor");
  const id = parseSubmissionId((await params).id);
  if (id === null) notFound();
  const submission = await getMentorSubmission(id);
  if (!submission) notFound();
  return <MentorReviewDetail profile={profile} submission={submission} />;
}
