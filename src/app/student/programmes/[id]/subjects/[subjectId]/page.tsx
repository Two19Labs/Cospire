import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { parsePositiveId } from "@/features/curriculum/curriculum";
import { getStudentSubject } from "@/features/curriculum/queries/student-programmes";
import { SubjectPlayerScreen } from "@/features/curriculum/student/subject-player";
import { resolveSelectedItemId } from "@/features/curriculum/student/subject-sequence";

export const metadata: Metadata = { title: "Subject" };

// One subject's study screen: outline sidebar and selected item in the right
// pane. `?item=` holds the selected item so refresh and back land on it.
export default async function StudentSubjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; subjectId: string }>;
  searchParams: Promise<{
    item?: string | string[];
    progress?: string | string[];
    testError?: string | string[];
  }>;
}) {
  const profile = await requireRole("student");
  const { id, subjectId: rawSubjectId } = await params;
  const courseId = parsePositiveId(id);
  const subjectId = parsePositiveId(rawSubjectId);
  if (courseId === null || subjectId === null) notFound();

  const query = await searchParams;
  const view = await getStudentSubject(courseId, subjectId, profile.id);
  if (!view) notFound();

  const requested = parsePositiveId(typeof query.item === "string" ? query.item : undefined);
  const selectedId = resolveSelectedItemId(view.sequence, requested);
  const selected = selectedId === null ? null : (view.sequence.find((item) => item.id === selectedId) ?? null);
  const progressFailed = (typeof query.progress === "string" ? query.progress : undefined) === "failed";
  const testError = typeof query.testError === "string" ? query.testError : undefined;

  return (
    <SubjectPlayerScreen
      profile={profile}
      progressFailed={progressFailed}
      selected={selected}
      testError={testError}
      view={view}
    />
  );
}
