import Link from "next/link";
import { ScrollPanel } from "@/shared/ui/scroll-panel";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { percent } from "@/features/analytics/aggregate";
import { dateFormat, showMarks } from "@/features/analytics/components/parts";
import type { StudentOverview } from "@/features/analytics/queries/views";
import { DeskDrawing, EmptyState } from "@/shared/ui";

import styles from "@/features/analytics/components/analytics.module.css";
import local from "./analytics-screen.module.css";

// The student's analytics (v9 "s-analytics"): three headline figures, the score
// over time beside section accuracy, the topics to work on, and every test.
// v9's "Revise" button on a topic has no module to point at here (topics are not
// tied to the curriculum), so it is not drawn. A row of "Every test" is the link
// to that attempt's result page.
export function StudentAnalyticsScreen({ overview, profile }: { overview: StudentOverview; profile: Profile }) {
  const attempts = overview.trends
    .flatMap((trend) => trend.attempts.map((attempt) => ({ attempt, trend })))
    .sort((a, b) => b.attempt.submittedAt.localeCompare(a.attempt.submittedAt));
  const latest = attempts.find((entry) => entry.attempt.score !== null);
  const points = attempts
    .slice(0, 8)
    .reverse()
    .flatMap(({ attempt, trend }) => {
      const value = share(attempt.score, trend.maxMarks);
      return value === null
        ? []
        : [{ label: `${trend.title.length > 16 ? `${trend.title.slice(0, 15)}…` : trend.title} · ${dayMonth.format(new Date(attempt.submittedAt)).replace("Sept", "Sep")}`, share: value }];
    });
  const rings = overview.bySection.filter((row) => row.accuracy !== null);

  return (
    <RoleShell profile={profile} title="Analytics">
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

          <div className={local.pair}>
            <section className="card">
              <div className={styles.cardHead}>
                <h2>Score Over Time</h2>
                <p>% of full marks</p>
              </div>
              {points.length ? <ScoreLine points={points} /> : <p className="muted">No scored attempt yet.</p>}
            </section>
            {rings.length ? (
              <section className="card">
                <div className={styles.cardHead}>
                  <h2>Section-wise Accuracy</h2>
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
                <h2>Topics to Work On</h2>
              </div>
              <div className="card flush">
                {overview.weakest.map((row) => (
                  <div className={`row ${local.topicRow}`} key={row.label}>
                    <div className="grow">
                      <span className="t">{row.label}</span>
                      <span className="s">
                        {row.questions} question{row.questions === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className={local.meter}>
                      <span aria-hidden="true" className={`bar ${local.meterBar}${topicTone(row.accuracy)}`}>
                        <i style={{ width: `${Math.round((row.accuracy ?? 0) * 100)}%` }} />
                      </span>
                      <b className="small">{percent(row.accuracy)}</b>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section className="sec">
            <div className="sh">
              <h2>Every Test</h2>
            </div>
            <ScrollPanel label="Every test">
              <div className="card flush">
                {attempts.map(({ attempt, trend }) => (
                  <Link className="row" href={`/student/attempts/${attempt.id}`} key={attempt.id}>
                    <div className="grow">
                      <span className="t">{trend.title}</span>
                      <span className="s">
                        {dateFormat.format(new Date(attempt.submittedAt))}
                        {attempt.proctored ? "" : " · unproctored"}
                      </span>
                    </div>
                    <span className="num" style={{ fontSize: "1.25rem" }}>
                      {showMarks(attempt.score)}
                      <small> / {showMarks(trend.maxMarks)}</small>
                    </span>
                    <span aria-hidden="true" className="go">
                      <Icon name="arrow" />
                    </span>
                  </Link>
                ))}
              </div>
            </ScrollPanel>
          </section>
        </>
      )}
    </RoleShell>
  );
}

// A share of full marks, null when the attempt has no score yet.
function share(score: number | null, max: number): number | null {
  if (score === null || max <= 0) return null;
  return Math.max(0, Math.min(1, score / max));
}

// A topic bar's colour, as v9 draws it: a strong topic is moss, the rest the
// ink of a default bar.
function topicTone(accuracy: number | null): string {
  return accuracy !== null && accuracy >= 0.8 ? " done" : "";
}

const dayMonth = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const ringColours = ["#182b50", "#4271c7", "#ffc24b", "#1f9d63", "#d23f3f"];

// Said out loud rather than left to be noticed: an attempt with no score yet is
// not counted in any figure, and a capped read is never presented as the whole.
function Notices({ awaiting, capped }: { awaiting: number; capped: StudentOverview["capped"] }) {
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
    <svg
      aria-label={`Scores: ${points.map((point) => `${point.label} ${Math.round(point.share * 100)} percent`).join(", ")}`}
      className={styles.chart}
      role="img"
      viewBox="0 0 600 230"
    >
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
