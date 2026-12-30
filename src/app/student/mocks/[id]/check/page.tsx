import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { parseId } from "@/features/question-bank/list-params";
import { attemptsIn } from "@/features/test-engine/attempt-course";
import { attemptLimit } from "@/features/test-engine/attempt-state";
import { SetupCheck } from "@/features/test-engine/components/setup-check";
import { isPhone } from "@/features/test-engine/device";
import { notOpenYet } from "@/features/test-engine/opening";
import { courseForMockPage, getStudentMock } from "@/features/test-engine/queries/student-mocks";

// The set-up check before a proctored mock. Nothing is written until its Start
// button, so no time runs here. next.config.ts allows the camera on this path
// alone, so the instructions page comes here with a full page load.
export default async function StudentMockCheckPage({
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
  const requested = parseId(typeof query.course === "string" ? query.course : undefined);
  const courseId = await courseForMockPage(profile.id, mockId, requested);
  const mock = await getStudentMock(mockId, courseId);
  if (!mock) notFound();
  // A sitting already under way: resuming has no check.
  const open = mock.attempts.find((attempt) => attempt.status === "in_progress");
  if (open) redirect(`/student/attempts/${open.id}`);

  const phone = isPhone((await headers()).get("user-agent"), query.touchDesktop === "1");
  const barred = phone && !mock.allowMobile;
  // An iPad that calls itself a Mac is only known here; a phone never sees this.
  const tablet = phone && query.touchDesktop === "1";
  // Anything with no check to make belongs on the instructions page.
  if (!mock.proctoringEnabled || barred || notOpenYet(mock.opensAt) || (phone && !tablet) || attemptsIn(mock.attempts, courseId).length >= attemptLimit(mock, courseId)) {
    const search = new URLSearchParams();
    if (courseId) search.set("course", String(courseId));
    if (barred) search.set("error", "phone");
    redirect(`/student/mocks/${mockId}?${search}`);
  }

  return <SetupCheck courseId={courseId} mockId={mock.id} tablet={tablet} title={mock.title} />;
}
