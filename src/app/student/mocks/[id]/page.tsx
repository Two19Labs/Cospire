import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { parseId } from "@/features/question-bank/list-params";
import { MockInstructionsScreen } from "@/features/test-engine/components/student-mock-screens";
import { isPhone } from "@/features/test-engine/device";
import { courseForMockPage, getStudentMock } from "@/features/test-engine/queries/student-mocks";

// The student's instructions before a mock (v9 "s-instr"): the exam's frame, the
// facts, "Before you begin" and the Start form. Nothing is written until Start,
// so reading this costs no time.
export default async function StudentMockPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("student");
  const mockId = parseId((await params).id);
  if (mockId === null) notFound();
  const query = await searchParams;
  // Opened from a programme: its attempts and results are that programme's.
  const requested = parseId(typeof query.course === "string" ? query.course : undefined);
  // The requested programme only while the student still holds it and it still
  // holds the mock; otherwise what a plain start would use.
  const courseId = await courseForMockPage(profile.id, mockId, requested);
  // Null when the student holds no grant: RLS hides the mock entirely.
  const mock = await getStudentMock(mockId, courseId);
  if (!mock) notFound();
  // A sitting already under way has its clock running: straight back into it.
  const open = mock.attempts.find((attempt) => attempt.status === "in_progress");
  if (open) redirect(`/student/attempts/${open.id}`);
  const error = query.error;
  return (
    <MockInstructionsScreen
      courseId={courseId}
      error={typeof error === "string" ? error : undefined}
      mock={mock}
      phone={isPhone((await headers()).get("user-agent"))}
    />
  );
}
