import Link from "next/link";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { DeskDrawing, EmptyState, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from "@/shared/ui";

import { percent } from "../aggregate";
import type {
  AttemptAnalytics,
  MentorAttemptRow,
  MockAnalytics,
  StudentOverview,
} from "../queries/views";
import { analyticsPageSize, type Capped } from "../queries/views";
import styles from "./analytics.module.css";
import { EssayMarkingPanel } from "@/features/test-engine/components/essay-marking-panel";

import { Bar, BreakdownPanels, dateFormat, Pager, ScoreLine, showMarks, Stat, Stats } from "./parts";

const share = (value: number | null, max: number) => (value === null || max <= 0 ? null : value / max);

function scoreOutOf(score: number | null, max: number | null): string {
  return score === null ? "Awaiting score" : `${showMarks(score)} / ${showMarks(max)}`;
}

// Said out loud rather than left to be noticed: an attempt with no score yet is
// not counted in any figure, and a capped read is never presented as the whole.
function Notices({ awaiting, capped }: { awaiting: number; capped: Capped | null }) {
  return (
    <>
      {awaiting ? (
        <p className="notice">
          {awaiting} submitted attempt{awaiting === 1 ? " is" : "s are"} awaiting a score and not counted in these figures.
        </p>
      ) : null}
      {capped ? (
        <p className="notice">
          These figures cover the latest {capped.shown} of {capped.total} submitted attempts.
        </p>
      ) : null}
    </>
  );
}

function proctoring(proctored: boolean): string {
  return proctored ? "Proctored" : "Unproctored (phone)";
}

// ---------------------------------------------------------------------------

export function AttemptAnalyticsScreen({
  back,
  data,
  essayNotice,
  profile,
}: {
  back: { href: string; label: string };
  data: AttemptAnalytics;
  // The outcome of a marker's last save, from the query string.
  essayNotice?: string;
  profile: Profile;
}) {
  return (
    <RoleShell profile={profile} title={data.title}>
      <AttemptAnalyticsBody data={data} />
      {/* Nothing is drawn when the paper carries no essay, which is every mock
          today. A student never sees the marking form: the panel is drawn for
          an admin or a mentor only, and the write is theirs alone by policy in
          any case. */}
      {profile.role === "student" ? null : <EssayMarkingPanel attemptId={data.attempt.id} notice={essayNotice} />}
      <div className="toolbar">
        <Link className="button button--secondary" href={back.href}>
          {back.label}
        </Link>
      </div>
    </RoleShell>
  );
}

// One attempt's score and breakdown, without the page around it: the analytics
// screen above, and a student's own mock page once they have sat it (owner,
// 2026-10-19).
export function AttemptAnalyticsBody({ data }: { data: AttemptAnalytics }) {
  const { attempt, breakdown, maxMarks, pendingEssays } = data;
  return (
    <>
      <section className="panel">
        <div className="panel__header">
          <div>
            <h2>{data.studentName ? `${data.studentName}’s attempt` : "Your attempt"}</h2>
            <p className="muted">
              Submitted {dateFormat.format(new Date(attempt.submittedAt))}
              {attempt.submittedBy === "timer" ? " when the time ran out" : ""} · {proctoring(attempt.proctored)}
            </p>
          </div>
        </div>
        {breakdown ? (
          <>
            <Stats>
              <Stat label={`score out of ${showMarks(maxMarks)}`} value={showMarks(attempt.score)} />
              <Stat label="attempted" value={breakdown.total.attempted} />
              <Stat label="correct" value={breakdown.total.correct} />
              <Stat label="wrong" value={breakdown.total.wrong} />
              <Stat label="not answered" value={breakdown.total.unattempted} />
              {pendingEssays ? <Stat label="awaiting marking" value={pendingEssays} /> : null}
              <Stat label="accuracy" value={percent(breakdown.total.accuracy)} />
            </Stats>
            <p className="muted">
              Accuracy is correct answers out of those with a right answer to compare against. Time per question is not
              recorded.
            </p>
            {pendingEssays ? (
              <p className="notice">
                {pendingEssays === 1 ? "One essay is" : `${pendingEssays} essays are`} waiting to be
                marked, so this score is not final. An unmarked essay counts as neither right nor wrong.
              </p>
            ) : null}
          </>
        ) : (
          <p className="notice">This attempt is awaiting its score. The breakdown appears once it has been scored.</p>
        )}
      </section>
      {breakdown ? <BreakdownPanels breakdown={breakdown} /> : null}
    </>
  );
}

// ---------------------------------------------------------------------------

const dayMonth = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const ringColours = ["#182b50", "#4271c7", "#9dbcf0", "#1f9d63", "#d23f3f"];

// A ring for one share, as v9 draws the section accuracy.
function Ring({ colour, label, value }: { colour: string; label: string; value: number }) {
  const circumference = 2 * Math.PI * 26;
  const share = Math.max(0, Math.min(1, value));
  return (
    <span className={styles.ring}>
      <svg aria-label={`${label} ${Math.round(share * 100)} percent`} height="84" role="img" viewBox="0 0 64 64" width="84">
        <circle cx="32" cy="32" fill="none" r="26" stroke="#e7eaf0" strokeWidth="8" />
        <circle
          cx="32"
          cy="32"
          fill="none"
          r="26"
          stroke={colour}
          strokeDasharray={`${(circumference * share).toFixed(1)} ${circumference.toFixed(1)}`}
          strokeLinecap="round"
          strokeWidth="8"
          transform="rotate(-90 32 32)"
        />
        <text fill="#182b50" fontFamily="inherit" fontSize="14" fontWeight="600" textAnchor="middle" x="32" y="37">
          {Math.round(share * 100)}%
        </text>
      </svg>
      {label}
    </span>
  );
}

// The student's analytics (v9 "s-analytics"), also the admin's view of one
// student: three headline figures, the score over time beside section accuracy,
// the topics to work on, and every test. v9's "Revise" button on a topic has no
// module to point at (topics are not tied to curriculum), so it is not drawn.
export function StudentOverviewScreen({
  attemptHref,
  heading,
  overview,
  profile,
  title,
}: {
  attemptHref: (attemptId: number) => string;
  heading: string;
  overview: StudentOverview;
  profile: Profile;
  title: string;
}) {
  const attempts = overview.trends
    .flatMap((trend) => trend.attempts.map((attempt) => ({ attempt, trend })))
    .sort((a, b) => b.attempt.submittedAt.localeCompare(a.attempt.submittedAt));
  const latest = attempts.find((entry) => entry.attempt.score !== null);
  const points = attempts
    .slice(0, 8)
    .reverse()
    .flatMap(({ attempt, trend }) => {
      const value = share(attempt.score, trend.maxMarks);
      return value === null ? [] : [{ date: dayMonth.format(new Date(attempt.submittedAt)).replace("Sept", "Sep"), name: trend.title, share: value }];
    });
  const rings = overview.bySection.filter((row) => row.accuracy !== null);

  return (
    <RoleShell description={heading} profile={profile} title={title}>
      <Notices awaiting={overview.awaiting} capped={overview.capped} />
      {overview.scored === 0 ? (
        <EmptyState
          art={<DeskDrawing />}
          description="Results appear here once a mock is submitted."
          title="No submitted mock yet."
        />
      ) : (
        <>
          <div className={styles.headline}>
            <div className="card">
              <p className="num">{percent(overview.total.accuracy)}</p>
              <p className={styles.headlineLabel}>Overall accuracy</p>
            </div>
            <div className="card">
              <p className="num">
                {latest ? showMarks(latest.attempt.score) : "—"}
                {latest ? <small>/{showMarks(latest.trend.maxMarks)}</small> : null}
              </p>
              <p className={styles.headlineLabel}>In last mock test</p>
            </div>
            <div className="card">
              <p className="num">{overview.scored}</p>
              <p className={styles.headlineLabel}>Tests taken</p>
            </div>
          </div>

          <div className={styles.pair}>
            <section className="card">
              <div className={styles.cardHead}>
                <h2 className="titled"><Icon name="chart" />Score over time</h2>
                <p>% of full marks</p>
              </div>
              {points.length ? <ScoreLine points={points} /> : <p className="muted">No scored attempt yet.</p>}
            </section>
            {rings.length ? (
              <section className="card">
                <div className={styles.cardHead}>
                  <h2 className="titled"><Icon name="target" />Section-wise accuracy</h2>
                </div>
                <div className={styles.rings}>
                  {rings.map((row, index) => (
                    <Ring colour={ringColours[index % ringColours.length]} key={row.label} label={row.label} value={row.accuracy ?? 0} />
                  ))}
                </div>
              </section>
            ) : null}
          </div>

          {overview.weakest.length ? (
            <section className="sec">
              <div className="sh">
                <h2 className="titled"><Icon name="book" />Topics to work on</h2>
                <p>Lowest accuracy first. A question left unanswered counts against its topic.</p>
              </div>
              <div className="card">
                {overview.weakest.map((row) => (
                  <div className={styles.topic} key={row.label}>
                    <div className={styles.topicName}>
                      <strong>{row.label}</strong>
                      <span>
                        {row.questions} question{row.questions === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className={styles.topicBar}>
                      <Bar label={percent(row.accuracy)} share={row.accuracy} weak={row.accuracy !== null && row.accuracy < 0.6} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section className="sec">
            <div className="sh">
              <h2 className="titled"><Icon name="test" />Every test</h2>
              <p>Each attempt, newest first.</p>
            </div>
            <div className="card">
              {attempts.map(({ attempt, trend }) => (
                <Link className={styles.attemptRow} href={attemptHref(attempt.id)} key={attempt.id}>
                  <div className={styles.attemptMain}>
                    <strong>{trend.title}</strong>
                    <span>
                      {dateFormat.format(new Date(attempt.submittedAt))}
                      {attempt.proctored ? "" : " · unproctored"}
                    </span>
                  </div>
                  <span className={styles.attemptScore}>{scoreOutOf(attempt.score, trend.maxMarks)}</span>
                  <span aria-hidden="true" className="go">
                    <Icon name="arrow" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        </>
      )}
    </RoleShell>
  );
}

// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------

export function MockAnalyticsScreen({ data, profile }: { data: MockAnalytics; profile: Profile }) {
  const { stats } = data;
  const most = Math.max(1, ...data.buckets.map((bucket) => bucket.count));
  return (
    <RoleShell profile={profile} title={data.title}>
      <section className="panel">
        <h2 className="titled"><Icon name="chart" />Summary</h2>
        <Notices awaiting={data.awaiting} capped={data.capped} />
        {stats.count === 0 ? <p className="muted">No scored attempt yet.</p> : null}
        <Stats>
          <Stat label="scored attempts" value={data.scored} />
          <Stat label="students" value={data.students} />
          <Stat label={`average of ${showMarks(data.maxMarks)}`} value={showMarks(stats.average)} />
          <Stat label="median" value={showMarks(stats.median)} />
          <Stat label="top score" value={showMarks(stats.top)} />
          <Stat label="proctored" value={data.proctored} />
          <Stat label="unproctored (phone)" value={data.unproctored} />
        </Stats>
      </section>

      {data.buckets.length ? (
        <section className="panel">
          <h2 className="titled"><Icon name="activity" />Score distribution</h2>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Score range</TableHeaderCell>
                <TableHeaderCell>Attempts</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.buckets.map((bucket, index) => (
                <TableRow key={bucket.from}>
                  <TableCell className={styles.num}>
                    {showMarks(bucket.from)} to {index === data.buckets.length - 1 ? showMarks(bucket.to) : `under ${showMarks(bucket.to)}`}
                  </TableCell>
                  <TableCell>
                    <Bar label={String(bucket.count)} share={bucket.count / most} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      ) : null}

      <BreakdownPanels breakdown={data.breakdown} />

      <section className="panel">
        <h2 className="titled"><Icon name="question" />Question by question</h2>
        <p className="muted">Share of scored attempts that got each question right, and that left it unanswered, numbered as the paper numbers them.</p>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Question</TableHeaderCell>
              <TableHeaderCell>Section · topic · difficulty</TableHeaderCell>
              <TableHeaderCell>Correct</TableHeaderCell>
              <TableHeaderCell>Not answered</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {data.questions.map(({ question, tally }) => {
              const right = tally.questions ? tally.correct / tally.questions : null;
              const skipped = tally.questions ? tally.unattempted / tally.questions : null;
              return (
                <TableRow key={question.id}>
                  <TableCell>
                    <Link href={`/admin/questions/${question.id}`}>Question {question.number}</Link>
                  </TableCell>
                  <TableCell>
                    {question.section} · {question.topic} · {question.difficulty}
                  </TableCell>
                  <TableCell>
                    <Bar label={percent(right)} share={right} weak={right !== null && right < 0.3} />
                  </TableCell>
                  <TableCell>
                    <Bar label={percent(skipped)} share={skipped} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </section>

      {data.attempts.length ? (
        <section className="panel">
          <h2 className="titled"><Icon name="clock" />Attempts</h2>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Student</TableHeaderCell>
                <TableHeaderCell>Submitted</TableHeaderCell>
                <TableHeaderCell>Score</TableHeaderCell>
                <TableHeaderCell>Proctoring</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.attempts.map((attempt) => (
                <TableRow key={attempt.id}>
                  <TableCell>
                    <Link href={`/admin/analytics/attempts/${attempt.id}`}>{attempt.studentName}</Link>
                  </TableCell>
                  <TableCell>{dateFormat.format(new Date(attempt.submittedAt))}</TableCell>
                  <TableCell className={styles.num}>{scoreOutOf(attempt.score, data.maxMarks)}</TableCell>
                  <TableCell>{proctoring(attempt.proctored)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      ) : null}

      <div className="toolbar">
        <Link className="button button--secondary" href="/admin/analytics">
          All analytics
        </Link>
      </div>
    </RoleShell>
  );
}

// ---------------------------------------------------------------------------

export function MentorAnalyticsScreen({
  page,
  profile,
  rows,
  total,
}: {
  page: number;
  profile: Profile;
  rows: MentorAttemptRow[];
  total: number;
}) {
  return (
    <RoleShell profile={profile} title="Student results">
      <section className="panel">
        <h2>Your students’ submitted mocks</h2>
        {rows.length ? (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Student</TableHeaderCell>
                <TableHeaderCell>Mock</TableHeaderCell>
                <TableHeaderCell>Submitted</TableHeaderCell>
                <TableHeaderCell>Score</TableHeaderCell>
                <TableHeaderCell>Proctoring</TableHeaderCell>
                <TableHeaderCell>Details</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.studentName}</TableCell>
                  <TableCell>{row.title}</TableCell>
                  <TableCell>{dateFormat.format(new Date(row.submittedAt))}</TableCell>
                  <TableCell className={styles.num}>{scoreOutOf(row.score, row.maxMarks)}</TableCell>
                  <TableCell>{proctoring(row.proctored)}</TableCell>
                  <TableCell>
                    <Link className="row-link" href={`/mentor/analytics/attempts/${row.id}`}>Breakdown</Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="muted">None of your assigned students has submitted a mock yet.</p>
        )}
        <Pager href={(value) => `/mentor/analytics?page=${value}`} page={page} size={analyticsPageSize} total={total} />
      </section>
    </RoleShell>
  );
}
