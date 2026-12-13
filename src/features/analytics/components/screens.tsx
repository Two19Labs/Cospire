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
  MockListRow,
  StudentListRow,
  StudentOverview,
} from "../queries/views";
import { analyticsPageSize, type Capped } from "../queries/views";
import styles from "./analytics.module.css";
import { EssayMarkingPanel } from "@/features/test-engine/components/essay-marking-panel";

import { Bar, BreakdownPanels, dateFormat, Pager, showMarks, Stat, Stats } from "./parts";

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
  const { attempt, breakdown, maxMarks } = data;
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
              {breakdown.total.pending ? <Stat label="awaiting marking" value={breakdown.total.pending} /> : null}
              <Stat label="accuracy" value={percent(breakdown.total.accuracy)} />
            </Stats>
            <p className="muted">
              Accuracy is correct answers out of those with a right answer to compare against. Time per question is not
              recorded.
            </p>
            {breakdown.total.pending ? (
              <p className="notice">
                {breakdown.total.pending === 1 ? "One essay is" : `${breakdown.total.pending} essays are`} waiting to be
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

// The score over time as a line, one point per scored attempt, newest eight.
function ScoreLine({ points }: { points: { label: string; share: number }[] }) {
  const x = (index: number) => (points.length === 1 ? 300 : 70 + (index * 460) / (points.length - 1));
  const y = (value: number) => 190 - value * 160;
  return (
    <svg aria-label={`Scores: ${points.map((point) => `${point.label} ${Math.round(point.share * 100)} percent`).join(", ")}`} className={styles.chart} role="img" viewBox="0 0 600 230">
      {[0, 0.25, 0.5, 0.75, 1].map((value) => (
        <g key={value}>
          <line stroke="rgba(24,43,80,.08)" x1="40" x2="590" y1={y(value)} y2={y(value)} />
          <text fill="#5b6478" fontSize="11" textAnchor="end" x="30" y={y(value) + 4}>
            {Math.round(value * 100)}%
          </text>
        </g>
      ))}
      <polyline fill="none" points={points.map((point, index) => `${x(index)},${y(point.share)}`).join(" ")} stroke="#182b50" strokeLinejoin="round" strokeWidth="2.5" />
      {points.map((point, index) => (
        <g key={index}>
          <circle cx={x(index)} cy={y(point.share)} fill="#fff" r="6" stroke="#182b50" strokeWidth="2" />
          <text fill="#182b50" fontSize="13" fontWeight="600" textAnchor="middle" x={x(index)} y={y(point.share) - 14}>
            {Math.round(point.share * 100)}%
          </text>
          <text fill="#5b6478" fontSize="12" textAnchor="middle" x={x(index)} y="214">
            {point.label}
          </text>
        </g>
      ))}
    </svg>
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
      return value === null ? [] : [{ label: `${trend.title.length > 16 ? `${trend.title.slice(0, 15)}…` : trend.title} · ${dayMonth.format(new Date(attempt.submittedAt))}`, share: value }];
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
                <h2>Score over time</h2>
                <p>% of full marks</p>
              </div>
              {points.length ? <ScoreLine points={points} /> : <p className="muted">No scored attempt yet.</p>}
            </section>
            {rings.length ? (
              <section className="card">
                <div className={styles.cardHead}>
                  <h2>Section-wise accuracy</h2>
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
                <h2>Topics to work on</h2>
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
              <h2>Every test</h2>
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

export function AdminAnalyticsHome({
  mocks,
  mockPage,
  profile,
  studentPage,
  students,
}: {
  mockPage: number;
  mocks: { rows: MockListRow[]; total: number };
  profile: Profile;
  studentPage: number;
  students: { rows: StudentListRow[]; total: number };
}) {
  const href = (mockPageValue: number, studentPageValue: number) =>
    `/admin/analytics?mocks=${mockPageValue}&students=${studentPageValue}`;
  return (
    <RoleShell profile={profile} title="Analytics">
      <section className="panel">
        <h2>Mocks</h2>
        {mocks.rows.length ? (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Mock</TableHeaderCell>
                <TableHeaderCell>Scored attempts</TableHeaderCell>
                <TableHeaderCell>Awaiting score</TableHeaderCell>
                <TableHeaderCell>Students</TableHeaderCell>
                <TableHeaderCell>Average score</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {mocks.rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link href={`/admin/analytics/mocks/${row.id}`}>{row.title}</Link>
                  </TableCell>
                  <TableCell className={styles.num}>{row.scored}</TableCell>
                  <TableCell className={styles.num}>{row.awaiting}</TableCell>
                  <TableCell className={styles.num}>{row.students}</TableCell>
                  <TableCell className={styles.num}>{showMarks(row.average)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="muted">No mocks yet.</p>
        )}
        <Pager href={(page) => href(page, studentPage)} page={mockPage} size={analyticsPageSize} total={mocks.total} />
      </section>

      <section className="panel">
        <h2>Students</h2>
        {students.rows.length ? (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Student</TableHeaderCell>
                <TableHeaderCell>Submitted attempts</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {students.rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link href={`/admin/analytics/students/${row.id}`}>{row.name}</Link>
                  </TableCell>
                  <TableCell className={styles.num}>{row.attempts}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="muted">No students yet.</p>
        )}
        <Pager href={(page) => href(mockPage, page)} page={studentPage} size={analyticsPageSize} total={students.total} />
      </section>
    </RoleShell>
  );
}

// ---------------------------------------------------------------------------

export function MockAnalyticsScreen({ data, profile }: { data: MockAnalytics; profile: Profile }) {
  const { stats } = data;
  const most = Math.max(1, ...data.buckets.map((bucket) => bucket.count));
  return (
    <RoleShell profile={profile} title={data.title}>
      <section className="panel">
        <h2>Summary</h2>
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
          <h2>Score distribution</h2>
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
        <h2>Question by question</h2>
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
          <h2>Attempts</h2>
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
                    <Link href={`/mentor/analytics/attempts/${row.id}`}>Breakdown</Link>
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
