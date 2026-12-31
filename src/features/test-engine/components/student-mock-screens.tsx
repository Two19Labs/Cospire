import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { DeskDrawing, EmptyState, SubmitButton, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from "@/shared/ui";

import { startAttemptAction } from "../actions/attempt-actions";
import { mockBack, attemptsCourse, attemptsIn, mockPageHref } from "../attempt-course";
import { attemptLimit, mockState } from "../attempt-state";
import { formatMarks } from "../marks";
import type { AttemptSummary, StudentMock } from "../queries/student-mocks";
import { ExamFrame } from "./exam-frame";
import { FullscreenOnSubmit } from "./fullscreen";
import { MockActions } from "./mock-actions";
import actionStyles from "./mock-actions.module.css";
import { RequestAttempt } from "./request-attempt";
import { TouchFlag } from "./touch-flag";
import styles from "./exam.module.css";

const dateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
const dateOnly = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

function attemptLabel(attempt: AttemptSummary): string {
  if (attempt.status === "in_progress") return "In progress";
  return attempt.score === null ? "Submitted" : `Score ${formatMarks(attempt.score)}`;
}

// The student's mocks (v9 "s-mocks"): one card of rows. v9 groups them by kind
// (full, sectional, topic) with filter chips; a mock carries no such kind here,
// so there is one list. Each row shows the latest score and what the student can
// do now.
export function StudentMocksScreen({ mocks, profile }: { mocks: StudentMock[]; profile: Profile }) {
  return (
    <RoleShell profile={profile} title="Mock tests">
      {mocks.length === 0 ? (
        <EmptyState
          art={<DeskDrawing />}
          description="When an administrator shares a mock test with you, it appears here."
          title="No mock tests yet."
        />
      ) : (
        <div className="card flush">
          {mocks.map((mock) => {
            const latest = mock.attempts[0];
            const courseId = attemptsCourse(mock.attempts);
            const used = attemptsIn(mock.attempts, courseId).length;
            const limit = attemptLimit(mock, courseId);
            return (
              <div className={`row mock-row ${actionStyles.row}`} key={mock.id}>
                <div aria-hidden="true" className="typ">
                  <Icon name="test" />
                </div>
                <div className="grow">
                  <span className="t">{mock.title}</span>
                  <span className="meta">
                    {mock.isTopicTest ? null : (
                      <span>
                        <Icon name="clock" />
                        {mock.durationMinutes} min
                      </span>
                    )}
                    <span>
                      <Icon name="flag" />
                      {used} of {limit} attempt{limit === 1 ? "" : "s"} used
                    </span>
                    {latest?.submittedAt ? (
                      <span>
                        <Icon name="check" />
                        {dateOnly.format(new Date(latest.submittedAt))}
                      </span>
                    ) : null}
                  </span>
                </div>
                {latest?.status === "submitted" && latest.score !== null ? (
                  <span className="num">{formatMarks(latest.score)}</span>
                ) : latest ? (
                  <span className="pill sky">{attemptLabel(latest)}</span>
                ) : null}
                <MockActions
                  courseId={courseId}
                  mockId={mock.id}
                  startHref={mockPageHref(mock.id, mock.attempts)}
                  state={mockState(mock, courseId)}
                  title={mock.title}
                />
              </div>
            );
          })}
        </div>
      )}
    </RoleShell>
  );
}

const startErrors: Record<string, string> = {
  choose: "This test is in more than one of your courses. Open it from the course you are studying.",
  empty: "This mock has no questions yet. Check back later.",
  failed: "The test could not be started. Try again.",
  limit: "You have used every attempt this mock allows.",
  opens: "This mock has not opened yet.",
  phone: "This mock cannot be taken on a phone. Open it on a laptop or desktop.",
};

// The paper at a glance (v9's meta line): time, sections, attempts.
function MockFacts({ courseId, mock }: { courseId: number | null; mock: StudentMock }) {
  const sections = mock.sections.length;
  const limit = attemptLimit(mock, courseId);
  return (
    <ul aria-label="About this test" className="meta mock-facts">
      {mock.isTopicTest ? null : (
        <li>
          <Icon name="clock" />
          {mock.durationMinutes} minutes
        </li>
      )}
      <li className="mock-facts__sections">
        <Icon name="layers" />
        {sections} section{sections === 1 ? "" : "s"}
      </li>
      <li>
        <Icon name="flag" />
        {attemptsIn(mock.attempts, courseId).length} of {limit} attempt{limit === 1 ? "" : "s"} used
      </li>
    </ul>
  );
}

// The mock's instructions (v9 "s-instr"), in the exam's own frame: what the
// student sees at /student/mocks/<id> before starting. A numbered "Before you
// begin" card beside a confirm-and-start card. Nothing is written until Start is
// pressed, so reading this costs no time. The tick is a plain required checkbox:
// no script, and the browser stops the post until it is ticked.
export function MockInstructionsScreen({
  courseId = null,
  error,
  mock,
  phone,
}: {
  courseId?: number | null;
  error?: string;
  mock: StudentMock;
  phone: boolean;
}) {
  const used = attemptsIn(mock.attempts, courseId).length;
  const state = mockState(mock, courseId);
  const opens = state.kind === "not_open" || state.kind === "done" ? state.opens : undefined;
  const sectional = mock.sections.some((section) => section.durationMinutes !== null);
  // A proctored mock on a computer goes to the set-up check first.
  const check = mock.proctoringEnabled && !phone;
  const agree = (
    <label className={styles.toggle}>
      <input required type="checkbox" />
      <span>I&apos;ve read the instructions and I&apos;m ready to start.</span>
    </label>
  );

  const rules: [string, string][] = [
    [
      "The paper.",
      sectional
        ? `${mock.sections.map((section) => `${section.title}${section.durationMinutes ? ` (${section.durationMinutes} min)` : ""}`).join(", ")}. The sections are timed and sat in order. You cannot return to a section once you leave it.`
        : mock.sections.length > 1
          ? `${mock.sections.map((section) => section.title).join(", ")}.`
          : "One section.",
    ],
  ];
  if (!mock.isTopicTest) {
    rules.push([
      "The timer.",
      sectional
        ? "Each section has its own clock, which starts when you begin it."
        : "One timer for the whole paper. You can move between questions freely.",
    ]);
  }
  rules.push(
    [
      "Marking.",
      mock.negativeMarking > 0
        ? `A wrong answer loses ${formatMarks(mock.negativeMarking)} mark${mock.negativeMarking === 1 ? "" : "s"} on ${mock.negativeMarkingTypes.map((type) => (type === "numerical" ? "typed-answer" : type === "mcq_multi" ? "multiple-answer" : "multiple-choice")).join(" and ")} questions. An unanswered question loses nothing.`
        : "There is no negative marking.",
    ],
    ["Review.", "Mark questions to revisit. Marked answers still count."],
    ["Saving.", "Answers save as you go."],
  );
  if (phone) rules.push(["Proctoring.", "You are on a phone, so this attempt will be recorded as unproctored."]);
  else if (mock.proctoringEnabled) {
    rules.push(["Proctoring.", "This test is proctored. Stay in full screen: leaving it, or switching tabs or windows, is recorded."]);
  } else rules.push(["Proctoring.", "This test is not proctored."]);

  return (
    <ExamFrame
      right={
        <Link className={styles.topBack} href={mockBack(courseId).href}>
          <Icon name="back" />
          {courseId === null ? "Back to mock tests" : "Back to course"}
        </Link>
      }
      title={mock.title}
    >
      <main className={styles.centre}>
        <div className={styles.intro}>
          <span className={styles.kicker}>Instructions</span>
          <h1>{mock.title}</h1>
          <MockFacts courseId={courseId} mock={mock} />
          {error && startErrors[error] ? <p className="notice notice--error">{startErrors[error]}</p> : null}
          <div className={styles.introGrid}>
            <section className={`${styles.introCard} ${styles.introCardMain}`}>
              <h2>Before you begin</h2>
              {mock.instructions ? <p className={styles.introText}>{mock.instructions}</p> : null}
              <ol className={styles.rules}>
                {rules.map(([lead, text]) => (
                  <li key={lead}>
                    <strong>{lead}</strong> {text}
                  </li>
                ))}
              </ol>
            </section>
            <section className={styles.introCard}>
              {state.kind === "done" ? (
                <p>
                  <Link className="button button--secondary" href={`/student/attempts/${state.latestId}`}>
                    View analysis
                  </Link>
                </p>
              ) : null}
              {phone && !mock.allowMobile ? (
                <p className="notice notice--error">{startErrors.phone}</p>
              ) : used >= attemptLimit(mock, courseId) ? (
                <>
                  <p className="muted">You have used every attempt.</p>
                  {state.kind === "done" ? <RequestAttempt courseId={courseId} mockId={mock.id} request={state.request} title={mock.title} /> : null}
                </>
              ) : opens ? (
                <p className="notice">
                  Opens {opens}. You can start it from then.
                </p>
              ) : check ? (
                // A plain form with a URL: a full page load, which is what
                // carries the header that allows the camera on the next page.
                <form action={`/student/mocks/${mock.id}/check`} className={styles.startForm}>
                  {courseId ? <input name="course" type="hidden" value={courseId} /> : null}
                  <TouchFlag />
                  {agree}
                  <SubmitButton className={styles.startButton}>
                    Start test <Icon name="arrow" />
                  </SubmitButton>
                  <p className={styles.hint}>No time runs until you press Start the test on the next screen.</p>
                </form>
              ) : (
                <form action={startAttemptAction} className={styles.startForm}>
                  <input name="mockId" type="hidden" value={mock.id} />
                  {courseId ? <input name="courseId" type="hidden" value={courseId} /> : null}
                  <TouchFlag />
                  <FullscreenOnSubmit />
                  {agree}
                  <SubmitButton className={styles.startButton} pendingLabel="Starting…">
                    Start test <Icon name="arrow" />
                  </SubmitButton>
                  {mock.isTopicTest ? null : <p className={styles.hint}>The timer starts as soon as you press Start.</p>}
                </form>
              )}
            </section>
          </div>
          {/* v9 opens a sat mock on its result; this page keeps the attempts
              reachable (and each result a link) below the instructions. */}
          {mock.attempts.length ? (
            <section className="sec">
              <div className="sh">
                <h2>Your attempts</h2>
              </div>
              <div className="card flush">
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeaderCell>Started</TableHeaderCell>
                      <TableHeaderCell>Result</TableHeaderCell>
                      <TableHeaderCell>Proctoring</TableHeaderCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {mock.attempts.map((attempt) => (
                      <TableRow key={attempt.id}>
                        <TableCell>
                          <Link href={`/student/attempts/${attempt.id}`}>{dateFormat.format(new Date(attempt.startedAt))}</Link>
                        </TableCell>
                        <TableCell>{attemptLabel(attempt)}</TableCell>
                        <TableCell>{attempt.proctored ? "Proctored" : "Unproctored (phone)"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </section>
          ) : null}
        </div>
      </main>
    </ExamFrame>
  );
}
