import Link from "next/link";

import { BreakdownPanels } from "@/features/analytics/components/parts";
import type { Breakdown } from "@/features/analytics/queries/views";
import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { ReportForm } from "@/features/support/components/report-form";
import { Panel, PanelLink, SubmitButton, Tabs } from "@/shared/ui";

import { startAttemptAction } from "../actions/attempt-actions";
import { isAnswered } from "../answer";
import { mockBack, mockPageHref } from "../attempt-course";
import { mockState, numberedSubmitted, type AttemptRequest } from "../attempt-state";
import type { AttemptView, PaperQuestion } from "../queries/attempt-view";
import type { QuestionKey } from "../queries/attempt-keys";
import type { AttemptSummary } from "../queries/student-mocks";
import { essaysNotCounted } from "../essay-choice";
import { formatMarks } from "../marks";
import { AttemptPicker } from "./attempt-picker";
import { CloseOnSubmit } from "./close-on-submit";
import { RequestAttempt } from "./request-attempt";
import { RichText } from "./rich-text";
import { TouchFlag } from "./touch-flag";
import { isEssayPending } from "../scoring";
import styles from "./result.module.css";

const dateOnly = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

// An answer or a key, as the student would read it: option text for a choice,
// the typed text or accepted forms for a typed answer, the essay as written.
function describe(question: PaperQuestion | undefined, value: unknown): string {
  if (!value || typeof value !== "object") return "—";
  const record = value as Record<string, unknown>;
  if (Array.isArray(record.options)) {
    const text = record.options.map((id) => {
      const index = question?.options.findIndex((option) => option.id === id) ?? -1;
      return index >= 0 ? `${String.fromCharCode(65 + index)}. ${question?.options[index].text}` : String(id);
    });
    return text.length ? text.join("; ") : "—";
  }
  if (typeof record.value === "string") return record.value || "—";
  if (typeof record.text === "string") return record.text || "—";
  if (Array.isArray(record.accepted)) return record.accepted.join(" or ");
  return "—";
}

function optionIds(value: unknown): string[] {
  if (!value || typeof value !== "object") return [];
  const options = (value as Record<string, unknown>).options;
  return Array.isArray(options) ? options.filter((id): id is string => typeof id === "string") : [];
}

type Verdict = "right" | "wrong" | "skipped" | "pending";

export type ResultTab = "analysis" | "solutions";

const verdictPill: Record<Verdict, string> = { pending: "sky", right: "moss", skipped: "", wrong: "clay" };

// The score as a share of full marks, as a ring. A negative score reads as empty.
function Ring({ score, total }: { score: number | null; total: number }) {
  const share = score === null || total <= 0 ? 0 : Math.max(0, Math.min(1, score / total));
  return (
    <svg
      aria-label={score === null ? "Score not available yet" : `${formatMarks(score)} out of ${formatMarks(total)}`}
      className={styles.ring}
      role="img"
      viewBox="0 0 120 120"
    >
      <circle cx="60" cy="60" fill="none" r="50" stroke="#e7eaf0" strokeWidth="10" />
      <circle
        cx="60"
        cy="60"
        fill="none"
        r="50"
        stroke="#182b50"
        strokeDasharray={`${(share * 314).toFixed(0)} 314`}
        strokeLinecap="round"
        strokeWidth="10"
        transform="rotate(-90 60 60)"
      />
      <text fill="#182b50" fontFamily="inherit" fontSize="26" fontWeight="600" textAnchor="middle" x="60" y="62">
        {score === null ? "—" : formatMarks(score)}
      </text>
      <text fill="#5b6478" fontSize="11" textAnchor="middle" x="60" y="80">
        out of {formatMarks(total)}
      </text>
    </svg>
  );
}

export function ResultScreen({
  breakdown,
  history,
  keys,
  message = null,
  panel,
  profile,
  returnLabel = null,
  returnTo = null,
  solution = null,
  tab = "analysis",
  view,
}: {
  // By section, topic and difficulty; null while the score is being worked out.
  breakdown: Breakdown | null;
  // Every attempt of this mock by this student, newest first.
  history: { attempts: AttemptSummary[]; maxAttempts: number; opensAt: string | null; requests: AttemptRequest[] };
  keys: Map<number, QuestionKey>;
  // The admin's message, only on the first submitted attempt.
  message?: string | null;
  // The page's `searchParams.panel`, for the "Report a mistake" drawer.
  panel?: string;
  profile: Profile;
  // For a topic test sat inline: the subject-study back link and its label.
  returnLabel?: string | null;
  returnTo?: string | null;
  // The paper number of the question open under Solutions; null is the first.
  solution?: number | null;
  tab?: ResultTab;
  view: AttemptView;
}) {
  const { attempt } = view;
  // Retake goes to the instructions page, in the programme the attempt belongs
  // to, so it counts against the same bucket.
  const retakeHref = mockPageHref(attempt.mockId, [{ courseId: attempt.courseId, status: attempt.status }]);
  const state = mockState(history, attempt.courseId);
  // Practice opened inline goes back to its subject item, and is tried again
  // from here without the mock's instructions page.
  const inlineReturn = view.mock.isTopicTest && returnTo ? returnTo : null;
  const returnQuery = inlineReturn ? `returnTo=${encodeURIComponent(inlineReturn)}` : null;
  const here = `/student/attempts/${attempt.id}${returnQuery ? `?${returnQuery}` : ""}`;
  const hereWith = (query: string) => `${here}${returnQuery ? "&" : "?"}${query}`;
  const back = inlineReturn
    ? { href: inlineReturn, label: returnLabel ?? "Back to subject" }
    : mockBack(attempt.courseId);
  const rows = view.items.map((item) => ({ item, response: view.responses.get(item.questionId) }));
  // An essay is marked by a person: until it is, it is pending, and it is
  // never counted as wrong. The row looks exactly like an unscored one, so the
  // question's type is what tells them apart.
  const isPending = (row: (typeof rows)[number]) =>
    isEssayPending({ type: view.questions.get(row.item.questionId)?.type ?? "mcq" }, row.response?.answer ?? null, row.response?.marksAwarded ?? null);
  const pendingEssays = rows.filter(isPending).length;
  // One essay counts in each section, so the others are not in the total.
  const notCounted = essaysNotCounted(
    rows
      .filter((row) => view.questions.get(row.item.questionId)?.type === "essay")
      .map(({ item, response }) => ({
        answered: isAnswered(response?.answer ?? null),
        id: item.questionId,
        marksAwarded: response?.marksAwarded ?? null,
        sectionId: item.sectionId,
      })),
  );
  const total = view.items.reduce(
    (sum, item) => sum + (notCounted.has(item.questionId) ? 0 : (view.questions.get(item.questionId)?.marks ?? 0)),
    0,
  );
  const accuracy = breakdown?.total.accuracy ?? null;
  const submitted = numberedSubmitted(history.attempts);
  const pickerOptions = submitted.map((entry) => ({
    id: entry.id,
    label: `Attempt ${entry.number}, ${entry.submittedAt ? dateOnly.format(new Date(entry.submittedAt)) : ""}, ${entry.score === null ? "awaiting score" : `${formatMarks(entry.score)}/${formatMarks(total)}`}`,
  }));

  const verdictOf = (row: (typeof rows)[number]): Verdict =>
    !isAnswered(row.response?.answer ?? null)
      ? "skipped"
      : isPending(row)
        ? "pending"
        : view.questions.get(row.item.questionId)?.type === "essay"
          ? "right"
          : row.response?.isCorrect
            ? "right"
            : "wrong";

  const sortedSections = [...view.sections].sort((a, b) => a.sortOrder - b.sortOrder);

  const open = rows.find((row) => row.item.number === solution) ?? rows[0];
  const openIndex = open ? rows.indexOf(open) : -1;

  return (
    <RoleShell
      actions={
        inlineReturn ? (
          state.kind === "resume" || (state.kind === "done" && state.canRetake && !state.opens) ? (
            <form action={startAttemptAction}>
              <input name="mockId" type="hidden" value={attempt.mockId} />
              {attempt.courseId === null ? null : <input name="courseId" type="hidden" value={attempt.courseId} />}
              <input name="returnTo" type="hidden" value={inlineReturn} />
              <TouchFlag />
              <SubmitButton pendingLabel="Starting…">{state.kind === "resume" ? "Continue" : "Try again"}</SubmitButton>
            </form>
          ) : undefined
        ) : state.kind === "resume" ? (
          <Link className="button button--secondary" href={`/student/attempts/${state.attemptId}`}>
            Resume
          </Link>
        ) : state.kind === "done" && state.canRetake && state.opens ? (
          <span className="pill">Opens {state.opens}</span>
        ) : state.kind === "done" && !state.canRetake ? (
          <RequestAttempt courseId={attempt.courseId} mockId={attempt.mockId} request={state.request} title={view.mock.title} />
        ) : (
          <Link className="button button--secondary" href={retakeHref}>
            Retake
          </Link>
        )
      }
      back={back}
      description={
        <span className="meta">
          <span>
            <Icon name="cal" />
            Submitted {attempt.submittedAt ? dateOnly.format(new Date(attempt.submittedAt)) : ""}
            {attempt.submittedBy === "timer" ? " when the time ran out" : ""}
          </span>
          {view.mock.isTopicTest ? null : (
            <span>
              <Icon name="clock" />
              {view.mock.durationMinutes} min
            </span>
          )}
        </span>
      }
      profile={profile}
      title={view.mock.title}
    >
      {/* Only does anything when the exam was sat in its own window. */}
      <CloseOnSubmit />

      {attempt.proctored ? null : (
        <p className="notice">
          <strong>Unproctored (phone).</strong> This attempt was taken on a phone, so it carries no proctoring record.
        </p>
      )}

      {pickerOptions.length > 1 ? <AttemptPicker current={attempt.id} options={pickerOptions} /> : null}

      <Tabs
        initial={tab}
        label="Result"
        tabs={[
            {
              key: "analysis",
              label: "Analysis",
              content: (
                <div className={styles.analysis}>
                  <section className={`card ${styles.hero}`}>
                    <Ring score={attempt.score} total={total} />
                    <div className={styles.figures}>
                      <div>
                        <p className="num">{breakdown?.total.correct ?? "—"}</p>
                        <p className={styles.figureLabel}>correct</p>
                      </div>
                      <div>
                        <p className="num">{breakdown?.total.wrong ?? "—"}</p>
                        <p className={styles.figureLabel}>wrong</p>
                      </div>
                      <div>
                        <p className="num">{breakdown?.total.unattempted ?? "—"}</p>
                        <p className={styles.figureLabel}>skipped</p>
                      </div>
                      <div>
                        <p className="num">{accuracy === null ? "—" : `${Math.round(accuracy * 100)}%`}</p>
                        <p className={styles.figureLabel}>accuracy</p>
                      </div>
                    </div>
                  </section>
                  {message ? (
                    <section className="card">
                      <h2 className={styles.messageTitle}>A message for you</h2>
                      <p className={styles.message}>{message}</p>
                    </section>
                  ) : null}
                  {pendingEssays ? (
                    <p className="notice">
                      {pendingEssays === 1 ? "Your essay is" : `${pendingEssays} of your essays are`} waiting to be marked by your
                      mentor, so this score is not final. An unmarked essay is not counted wrong.
                    </p>
                  ) : null}
                  {breakdown ? (
                    <BreakdownPanels breakdown={breakdown} />
                  ) : (
                    <p className="callout">Your score is being worked out. Refresh in a moment.</p>
                  )}
                </div>
              ),
            },
            {
              key: "solutions",
              label: "Solutions",
              content: open ? (
                (() => {
          const question = view.questions.get(open.item.questionId);
          const key = keys.get(open.item.questionId);
          const verdict = verdictOf(open);
          const passage = open.item.stimulusId === null ? null : view.questions.get(open.item.stimulusId);
          const yours = new Set(optionIds(open.response?.answer));
          const right = new Set(optionIds(key?.correctAnswer));
          const choice = question && question.options.length > 0 && question.type !== "numerical" && question.type !== "essay";
          const tried = verdict !== "skipped";
          const sectionOf = view.sections.find((section) => section.id === open.item.sectionId);
          const link = (number: number) => hereWith(`tab=solutions&sol=${number}`);
          const previous = openIndex > 0 ? rows[openIndex - 1] : null;
          const next = openIndex < rows.length - 1 ? rows[openIndex + 1] : null;
          const awarded = open.response?.marksAwarded ?? null;
          // Moving within a set leaves the page where it is, passage in view.
          const staysInSet = (row: typeof previous) =>
            open.item.stimulusId !== null && row?.item.stimulusId === open.item.stimulusId ? false : undefined;
          const stem = (
            <>
              {question ? <RichText className={styles.body} text={question.body} /> : null}
              {question?.imageUrls.map((url) => (
                // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not optimisable
                <img alt="" className={`${styles.image} ${styles.figure}`} key={url} src={url} />
              ))}
            </>
          );
          // A passage, or a graph of the question's own, stands on the left.
          const beside = passage !== null || (question?.imageUrls.length ?? 0) > 0;
          const spare = notCounted.has(open.item.questionId) && verdict !== "pending";
          const verdictLabel = spare
            ? "Not counted · only one essay counts"
            : verdict === "right"
              ? question?.type === "essay"
                ? `Marked · ${formatMarks(awarded ?? 0)} of ${formatMarks(question.marks)}`
                : `Correct · +${formatMarks(awarded ?? question?.marks ?? 0)}`
              : verdict === "wrong"
                ? `Wrong · ${awarded !== null && awarded < 0 ? `minus ${formatMarks(Math.abs(awarded))}` : formatMarks(awarded ?? 0)}`
                : verdict === "pending"
                  ? "Waiting to be marked"
                  : "Skipped · 0";
          return (
            <div className={styles.solutions}>
              <section className={`card ${styles.solution}`}>
                <div className={styles.solutionHead}>
                  <h2>Question {open.item.number}</h2>
                  {sectionOf ? <span className="pill">{sectionOf.title}</span> : null}
                  <span className={`pill ${verdictPill[spare ? "skipped" : verdict]}`}>{verdictLabel}</span>
                </div>
                {/* The data on the left, staying in view, and the answer beside it;
                    stacked on a phone. */}
                <div className={beside ? styles.split : undefined}>
                  {passage ? (
                    <div className={styles.passage} key={passage.id}>
                      <RichText className={styles.body} text={passage.body} />
                      {passage.imageUrls.map((url) => (
                        // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not optimisable
                        <img alt="" className={`${styles.image} ${styles.figure}`} key={url} src={url} />
                      ))}
                    </div>
                  ) : beside ? (
                    <div className={styles.stay}>{stem}</div>
                  ) : null}
                  <div className={styles.column}>
                    {passage || !beside ? stem : null}
                    {choice ? (
                      <div className={styles.options}>
                        {question.options.map((option, position) => {
                          const isRight = right.has(option.id);
                          const isYours = yours.has(option.id);
                          return (
                            <div
                              className={`${styles.option} ${isRight ? styles.optionRight : isYours ? styles.optionWrong : ""}`}
                              key={option.id}
                            >
                              <span aria-hidden="true" className={styles.letter}>
                                {String.fromCharCode(65 + position)}
                              </span>
                              <RichText text={option.text} />
                              {isRight ? <span className="pill moss">Correct answer</span> : null}
                              {isYours && !isRight ? <span className="pill clay">Your answer</span> : null}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className={styles.answers}>
                        <div className="tile">
                          <p className="k">Your answer</p>
                          <p>{tried ? describe(question, open.response?.answer) : "—"}</p>
                        </div>
                        {question?.type === "essay" ? null : (
                          <div className="tile">
                            <p className="k">Correct answer</p>
                            <p>{key ? describe(question, key.correctAnswer) : "—"}</p>
                          </div>
                        )}
                      </div>
                    )}
                    {key && (key.solution || key.solutionImageUrls.length > 0) ? (
                      <div className={`tile ${styles.explain}`}>
                        <p className="k">Solution</p>
                        {key.solution ? <RichText className={styles.solutionText} text={key.solution} /> : null}
                        {key.solutionImageUrls.map((url) => (
                          // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not optimisable
                          <img alt="" className={styles.image} key={url} src={url} />
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
                <div className={styles.pager}>
                  <Link className="button button--ghost button--compact" href={link((previous ?? open).item.number)} rel="prev" scroll={staysInSet(previous)}>
                    Previous
                  </Link>
                  <PanelLink className="link xs" name="report-mistake" title="Report a mistake">
                    Report a mistake
                  </PanelLink>
                  <Link className="button button--primary button--compact" href={link((next ?? open).item.number)} rel="next" scroll={staysInSet(next)}>
                    Next
                  </Link>
                </div>
              </section>

              <nav aria-label="Jump to a question" className={`tile ${styles.jump}`}>
                <p className="k">Jump to a question</p>
                {(sortedSections.length ? sortedSections : [null]).map((section) => {
                  const inSection = section ? rows.filter((row) => row.item.sectionId === section.id) : rows;
                  return (
                    <div key={section?.id ?? "all"}>
                      {section ? <p className={styles.jumpTitle}>{section.title}</p> : null}
                      <div className={styles.jumpGrid}>
                        {inSection.map((row) => {
                          const state = verdictOf(row);
                          return (
                            <Link
                              aria-current={row === open ? "step" : undefined}
                              aria-label={`Question ${row.item.number}: ${state === "right" ? "correct" : state === "wrong" ? "wrong" : state === "pending" ? "waiting to be marked" : "not answered"}`}
                              className={`${styles.cell} ${state === "right" ? styles.cellRight : state === "wrong" ? styles.cellWrong : ""} ${row === open ? styles.cellCurrent : ""}`}
                              href={link(row.item.number)}
                              key={row.item.questionId}
                            >
                              {row.item.number}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </nav>
            </div>
          );
                })()
              ) : null,
            },
        ]}
      />
      <Panel current={panel} name="report-mistake" title="Report a mistake">
        <p className="muted">Goes to the Cospire team with this page attached.</p>
        <ReportForm kind="mistake" page={here} />
      </Panel>
    </RoleShell>
  );
}
