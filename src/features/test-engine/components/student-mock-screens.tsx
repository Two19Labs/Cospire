import Link from "next/link";
import type { ReactNode } from "react";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { DeskDrawing, EmptyState, SubmitButton, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from "@/shared/ui";

import { startAttemptAction } from "../actions/attempt-actions";
import { attemptsCourse, attemptsIn, mockPageHref } from "../attempt-course";
import { formatMarks } from "../marks";
import type { AttemptSummary, StudentMock } from "../queries/student-mocks";
import { ExamFrame } from "./exam-frame";
import { FullscreenOnSubmit } from "./fullscreen";
import { AttemptLink } from "./own-window";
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
// so there is one list. Each row shows what the student can act on: the latest
// result, or "Not started".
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
            const used = attemptsIn(mock.attempts, attemptsCourse(mock.attempts)).length;
            return (
              <Link className="row mock-row" href={mockPageHref(mock.id, mock.attempts)} key={mock.id}>
                <div aria-hidden="true" className="typ">
                  <Icon name="test" />
                </div>
                <div className="grow">
                  <span className="t">{mock.title}</span>
                  <span className="meta">
                    <span>
                      <Icon name="clock" />
                      {mock.durationMinutes} min
                    </span>
                    <span>
                      <Icon name="flag" />
                      {used} of {mock.maxAttempts} attempt{mock.maxAttempts === 1 ? "" : "s"} used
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
                ) : (
                  <span className="pill sky">{latest ? attemptLabel(latest) : "Not started"}</span>
                )}
                <span aria-hidden="true" className="go">
                  <Icon name="arrow" />
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </RoleShell>
  );
}

const startErrors: Record<string, string> = {
  choose: "This test is in more than one of your programmes. Open it from the programme you are studying.",
  failed: "The test could not be started. Try again.",
  limit: "You have used every attempt this mock allows.",
  phone: "This mock cannot be taken on a phone. Open it on a laptop or desktop.",
};

// The paper at a glance (v9's meta line): time, sections, marking, attempts.
function MockFacts({ courseId, mock }: { courseId: number | null; mock: StudentMock }) {
  return (
    <ul aria-label="About this test" className="meta mock-facts">
      <li>
        <Icon name="clock" />
        {mock.durationMinutes} minutes
      </li>
      {mock.sections.length > 1 ? (
        <li>
          <Icon name="layers" />
          {mock.sections.length} sections
        </li>
      ) : null}
      <li>
        <Icon name="minus" />
        {mock.negativeMarking > 0 ? `−${formatMarks(mock.negativeMarking)} per wrong answer` : "No negative marking"}
      </li>
      <li>
        <Icon name="flag" />
        {attemptsIn(mock.attempts, courseId).length} of {mock.maxAttempts} attempt{mock.maxAttempts === 1 ? "" : "s"} used
      </li>
    </ul>
  );
}

// `?course=` carried from page to page, so an attempt started from a programme
// belongs to it.
function courseQuery(courseId: number | null | undefined): string {
  return courseId ? `?course=${courseId}` : "";
}

// One mock (v9 "s-mocks" drawer, as a page): its facts, the button that opens
// the instructions, the latest result's analytics, and every attempt.
export function StudentMockScreen({
  analytics = null,
  courseId = null,
  mock,
  phone,
  profile,
}: {
  // The latest submitted attempt's analytics, drawn by the analytics feature.
  analytics?: ReactNode;
  courseId?: number | null;
  mock: StudentMock;
  phone: boolean;
  profile: Profile;
}) {
  const open = mock.attempts.find((attempt) => attempt.status === "in_progress");
  const used = attemptsIn(mock.attempts, courseId).length;

  return (
    <RoleShell back={{ href: "/student/mocks", label: "Mock tests" }} profile={profile} title={mock.title}>
      {/* A short summary only: the instructions are on the page the button
          opens, and the clock starts from the Start button there. */}
      <section className="card">
        <MockFacts courseId={courseId} mock={mock} />
        <div className="toolbar mock-actions">
          {open ? (
            <Link className="button button--primary" href={`/student/attempts/${open.id}`}>
              Resume test
            </Link>
          ) : phone && !mock.allowMobile ? (
            <p className="notice notice--error">{startErrors.phone}</p>
          ) : used >= mock.maxAttempts ? (
            <p className="muted">{startErrors.limit}</p>
          ) : (
            <AttemptLink href={`/student/mocks/${mock.id}/start${courseQuery(courseId)}`}>{used === 0 ? "Read instructions and start" : "Attempt again"}</AttemptLink>
          )}
        </div>
      </section>

      {analytics}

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
    </RoleShell>
  );
}

// The mock's instructions (v9 "s-instr"), in the exam's own frame: what
// "Attempt mock" opens. A numbered "Before you begin" card beside a confirm-and-
// start card. Nothing is written until Start is pressed, so reading this costs no
// time. The tick is a plain required checkbox: no script, and the browser stops
// the post until it is ticked.
export function MockInstructionsScreen({
  courseId = null,
  error,
  mock,
  phone,
  profile,
}: {
  courseId?: number | null;
  error?: string;
  mock: StudentMock;
  phone: boolean;
  profile: Profile;
}) {
  const used = attemptsIn(mock.attempts, courseId).length;
  const sectional = mock.sections.some((section) => section.durationMinutes !== null);

  const rules: [string, string][] = [
    [
      "The paper.",
      sectional
        ? `${mock.sections.map((section) => `${section.title}${section.durationMinutes ? ` (${section.durationMinutes} min)` : ""}`).join(", ")}. The sections are timed and sat in order. You cannot return to a section once you leave it.`
        : mock.sections.length > 1
          ? `${mock.sections.map((section) => section.title).join(", ")}.`
          : "One section.",
    ],
    [
      "The timer.",
      sectional
        ? "Each section has its own clock, which starts when you begin it."
        : "One timer for the whole paper. You can move between questions freely.",
    ],
    [
      "Marking.",
      mock.negativeMarking > 0
        ? `A wrong answer loses ${formatMarks(mock.negativeMarking)} mark${mock.negativeMarking === 1 ? "" : "s"} on ${mock.negativeMarkingTypes.map((type) => (type === "numerical" ? "typed-answer" : type === "mcq_multi" ? "multiple-answer" : "multiple-choice")).join(" and ")} questions. An unanswered question loses nothing.`
        : "There is no negative marking.",
    ],
    ["The clock.", "It starts when you press Start test and is kept by the server: closing the page does not stop it."],
    ["Attempts.", mock.maxAttempts === 1 ? "You have one attempt." : `You have ${mock.maxAttempts} attempts.`],
  ];
  if (phone) rules.push(["Proctoring.", "You are on a phone, so this attempt will be recorded as unproctored."]);
  else if (mock.proctoringEnabled) {
    rules.push(["Proctoring.", "This test is proctored. Stay in full screen: leaving it, or switching tabs or windows, is recorded."]);
  }

  return (
    <ExamFrame
      right={
        <Link className={styles.topButton} href={`/student/mocks/${mock.id}${courseQuery(courseId)}`}>
          Back to the mock
        </Link>
      }
      sub={profile.name}
      title={mock.title}
    >
      <main className={styles.centre}>
        <div className={styles.intro}>
          <span className={styles.eyebrow}>Instructions</span>
          <h1>{mock.title}</h1>
          <MockFacts courseId={courseId} mock={mock} />
          {error && startErrors[error] ? <p className="notice notice--error">{startErrors[error]}</p> : null}
          <div className={styles.introGrid}>
            <section className={styles.introCard}>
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
              {phone && !mock.allowMobile ? (
                <p className="notice notice--error">{startErrors.phone}</p>
              ) : used >= mock.maxAttempts ? (
                <p className="muted">{startErrors.limit}</p>
              ) : (
                <form action={startAttemptAction} className={styles.startForm}>
                  <input name="mockId" type="hidden" value={mock.id} />
                  {courseId ? <input name="courseId" type="hidden" value={courseId} /> : null}
                  <TouchFlag />
                  <FullscreenOnSubmit />
                  <label className={styles.agree}>
                    <input name="agree" required type="checkbox" />
                    <span>I&apos;ve read the instructions and I&apos;m ready to start.</span>
                  </label>
                  <SubmitButton pendingLabel="Starting…">Start test</SubmitButton>
                  <p className={styles.hint}>The timer starts as soon as you press Start.</p>
                </form>
              )}
            </section>
          </div>
        </div>
      </main>
    </ExamFrame>
  );
}
