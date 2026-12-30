import { notFound } from "next/navigation";

import { getAttemptAnalytics } from "@/features/analytics/queries/views";
import { requireRole } from "@/features/auth/guards";
import { parseId } from "@/features/question-bank/list-params";
import { numberedSubmitted } from "@/features/test-engine/attempt-state";
import { AttemptScreen } from "@/features/test-engine/components/attempt-screen";
import { ResultScreen } from "@/features/test-engine/components/result-screen";
import { getAttemptKeys } from "@/features/test-engine/queries/attempt-keys";
import { getAttemptView } from "@/features/test-engine/queries/attempt-view";
import { getMockAttempts, getMockMessage, getSubjectTitle } from "@/features/test-engine/queries/student-mocks";
import { safeReturnTo, subjectIdFromReturnTo } from "@/features/test-engine/return-to";
import { scoreAndStore } from "@/features/test-engine/score-attempt";

function first(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export default async function StudentAttemptPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("student");
  const attemptId = parseId((await params).id);
  if (attemptId === null) notFound();
  // Null for anyone but the attempt's owner: RLS returns it to no one else.
  let view = await getAttemptView(attemptId);
  if (!view) notFound();

  // Submitted but awaiting a score: closed as the timer's while the student was
  // away, or cleared by a question edit. RLS has just returned the attempt to
  // its owner, which is the check the server-key write relies on.
  if (view.attempt.status === "submitted" && view.attempt.score === null) {
    await scoreAndStore(attemptId);
    view = (await getAttemptView(attemptId)) ?? view;
  }

  const query = await searchParams;
  // Only a topic test honours a return path, and only a validated subject-study
  // path; normal mocks ignore it entirely.
  const returnTo = view.mock.isTopicTest ? safeReturnTo(first(query.returnTo)) : null;

  if (view.attempt.status === "submitted") {
    const [keys, analytics, history] = await Promise.all([
      getAttemptKeys(view.items.map((item) => item.questionId)),
      getAttemptAnalytics(attemptId, "student"),
      getMockAttempts(view.attempt.mockId),
    ]);
    // The admin's message goes with the first submitted attempt only.
    const firstId = numberedSubmitted(history.attempts).at(-1)?.id;
    const message = firstId === attemptId ? await getMockMessage(view.attempt.mockId) : null;
    const tab = first(query.tab);
    const solution = Number(first(query.sol));
    const subjectId = returnTo ? subjectIdFromReturnTo(returnTo) : null;
    const subjectTitle = subjectId === null ? null : await getSubjectTitle(subjectId);
    const returnLabel = returnTo ? (subjectTitle ? `Back to ${subjectTitle}` : "Back to subject") : null;
    return (
      <ResultScreen
        breakdown={analytics?.breakdown ?? null}
        history={history}
        keys={keys}
        message={message}
        panel={first(query.panel)}
        profile={profile}
        returnLabel={returnLabel}
        returnTo={returnTo}
        solution={Number.isSafeInteger(solution) && solution > 0 ? solution : null}
        tab={tab === "solutions" ? "solutions" : "analysis"}
        view={view}
      />
    );
  }

  const q = Number(first(query.q));
  return (
    <AttemptScreen
      auto={first(query.auto) === "1"}
      confirm={first(query.confirm)}
      error={first(query.error)}
      profile={profile}
      q={Number.isSafeInteger(q) && q > 0 ? q : null}
      returnTo={returnTo}
      view={view}
    />
  );
}
