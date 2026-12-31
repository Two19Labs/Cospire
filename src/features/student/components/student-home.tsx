import Link from "next/link";
import type { ReactNode } from "react";

import type { StudentReportPage } from "@/features/ars-report/queries/list-reports";
import type { StudentProcess } from "@/features/ars/queries/student-process";
import { Icon, type IconName } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { CourseRow } from "@/features/curriculum/components/student-programme";
import type { StudentProgrammeRow } from "@/features/curriculum/queries/student-programmes";

import { CollegeLogo, withLogo } from "@/shared/ui";

import type { HomeNext } from "../queries/home-next";
import type { HomePractice } from "../queries/home-practice";

import styles from "./student-home.module.css";

// The student's home (v9 "s-home"): a greeting, the next thing to do, a row
// per course with its progress and a Resume or Start button, the
// application-readiness block when the student holds an ARS process, and a
// practice-and-resources block.
//
// Every figure is one the platform already stores: the section rings come from
// the same per-section accuracy as the analytics screen. What v9 shows beyond
// that (a "Next: Mock 02" line and a "School" line) has no data behind it and is
// left out. The logo comes from the title (see CollegeLogo).

// India's hour decides the greeting, by fixed offset like every date here.
function greeting(now: Date): string {
  const hour = new Date(now.getTime() + 5.5 * 60 * 60 * 1000).getUTCHours();
  return hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";
}

const stepsDone = (process: StudentProcess) =>
  process.rounds.filter((round) => round.state === "waiting" || round.state === "reviewed" || round.state === "done").length;

function Tool({
  children,
  cta,
  href,
  icon,
  label,
}: {
  children: ReactNode;
  cta: string;
  href: string;
  icon: IconName;
  label: string;
}) {
  return (
    <Link href={href}>
      <div className="tool-head">
        <span aria-hidden="true" className="icc">
          <Icon name={icon} />
        </span>
        <p className="tool-label">{label}</p>
      </div>
      <div className="tool-body">{children}</div>
      <span className="go tool-go">
        {cta}
        <Icon name="arrow" />
      </span>
    </Link>
  );
}

const RAMP: [number, [number, number, number]][] = [
  [0, [159, 183, 226]],
  [25, [97, 137, 208]],
  [50, [66, 113, 199]],
  [75, [42, 77, 142]],
  [100, [24, 43, 80]],
];

// v9's rampAt: the gauge's blue climbs with the score.
function rampAt(value: number): string {
  const p = Math.max(0, Math.min(100, value));
  for (let i = 1; i < RAMP.length; i += 1) {
    const [p1, c1] = RAMP[i];
    const [p0, c0] = RAMP[i - 1];
    if (p <= p1) {
      const t = (p - p0) / (p1 - p0);
      return `rgb(${c0.map((v, j) => Math.round(v + (c1[j] - v) * t)).join(",")})`;
    }
  }
  return "rgb(24,43,80)";
}

// The half-ring of the last mock's score (v9's Mock tests tile).
function MockGauge({ max, score }: { max: number; score: number }) {
  const share = max > 0 ? Math.max(0, Math.min(100, (score / max) * 100)) : 0;
  return (
    <div className="tool-gauge">
      <svg aria-label={`Last mock ${score} out of ${max}`} height="75" role="img" viewBox="0 0 120 68" width="132">
        <path d="M10 60A50 50 0 0 1 110 60" fill="none" stroke="#e7eaf0" strokeLinecap="round" strokeWidth="11" />
        <path
          d="M10 60A50 50 0 0 1 110 60"
          fill="none"
          pathLength="100"
          stroke={rampAt(share)}
          strokeDasharray={`${(Math.round(share * 10) / 10).toFixed(1)} 100`}
          strokeLinecap="round"
          strokeWidth="11"
        />
        <text fill="#182b50" fontFamily="inherit" fontSize="22" fontWeight="600" textAnchor="middle" x="60" y="56">
          {score}
        </text>
      </svg>
      <div className="tool-gauge__note">
        <p className="small tool-strong">
          {score}/{max}
        </p>
        <p className="xs muted">In last mock test</p>
      </div>
    </div>
  );
}

const RING_COLOURS = ["#182b50", "#4271c7", "#ffc24b"];

function shortLabel(label: string): string {
  const words = label.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word));
  if (words.length > 1) {
    return words
      .slice(0, 3)
      .map((word) => word[0]?.toUpperCase())
      .join("");
  }
  return label.length > 4 ? label.slice(0, 4) : label;
}

// The section-accuracy rings of the Analytics tile (v9's rings).
function SectionRings({ sections }: { sections: { accuracy: number; label: string }[] }) {
  const circumference = 2 * Math.PI * 26;
  return (
    <div className="rings">
      {sections.map((section, index) => {
        const share = Math.max(0, Math.min(1, section.accuracy));
        return (
          <span className="ring" key={section.label}>
            <svg aria-label={`${section.label} ${Math.round(share * 100)} percent`} height="58" role="img" viewBox="0 0 64 64" width="58">
              <circle cx="32" cy="32" fill="none" r="26" stroke="#e3e9f6" strokeWidth="8" />
              <circle
                cx="32"
                cy="32"
                fill="none"
                r="26"
                stroke={RING_COLOURS[index % RING_COLOURS.length]}
                strokeDasharray={`${(circumference * share).toFixed(1)} ${circumference.toFixed(1)}`}
                strokeLinecap="round"
                strokeWidth="8"
                transform="rotate(-90 32 32)"
              />
              <text fill="#182b50" fontFamily="inherit" fontSize="14" fontWeight="600" textAnchor="middle" x="32" y="37">
                {Math.round(share * 100)}%
              </text>
            </svg>
            <span aria-hidden="true">{shortLabel(section.label)}</span>
          </span>
        );
      })}
    </div>
  );
}

// The fanned sheets of the Documents tile (v9 draws three).
function DocStack() {
  const sheet = (cx: number, cy: number, rotate: number, accent: string) => (
    <g transform={`rotate(${rotate} ${cx} ${cy})`}>
      <rect fill="#fff" height="64" rx="7" stroke="#dfe4ee" width="50" x={cx - 25} y={cy - 32} />
      <rect fill={accent} height="5" rx="2.5" width="30" x={cx - 19} y={cy - 25} />
      <rect fill="#e7eaf0" height="3" rx="1.5" width="38" x={cx - 19} y={cy - 14} />
      <rect fill="#e7eaf0" height="3" rx="1.5" width="38" x={cx - 19} y={cy - 7} />
      <rect fill="#e7eaf0" height="3" rx="1.5" width="38" x={cx - 19} y={cy} />
      <rect fill="#e7eaf0" height="3" rx="1.5" width="27" x={cx - 19} y={cy + 7} />
    </g>
  );
  return (
    <svg aria-hidden="true" height="75" viewBox="0 0 112 75" width="112">
      {sheet(29, 40, -9, "#9fb7e2")}
      {sheet(55, 38, -2, "#6189d0")}
      {sheet(83, 40, 6, "#ffc24b")}
    </svg>
  );
}

export function StudentHome({
  next,
  practice,
  processes,
  profile,
  programmes,
  reports,
}: {
  next: HomeNext | null;
  practice: HomePractice;
  processes: StudentProcess[];
  profile: Profile;
  programmes: { pageCount: number; rows: StudentProgrammeRow[] };
  reports: StudentReportPage;
}) {
  const firstName = profile.name.trim().split(/\s+/)[0] || profile.name;
  const now = new Date();
  const scoreByCourse = new Map(reports.rows.map((row) => [row.courseTitle, row.overallScore]));
  const rings =
    practice.sections.length > 0
      ? practice.sections
      : practice.accuracy !== null
        ? [{ accuracy: practice.accuracy, label: "All" }]
        : [];

  return (
    <RoleShell
      heading={`${greeting(now)}, ${firstName}`}
      profile={profile}
      title="Home"
    >
      {next ? (
        <section aria-label="Next up" className="card flush">
          <div className={`row ${styles.next}`}>
            <div className={`grow ${styles.nextText}`}>
              <span className="t">{next.title}</span>
              {next.courseTitle || next.kind === "mock" || next.kind === "practice" ? (
                <span className={`s ${styles.nextSub}`}>{next.courseTitle ?? (next.kind === "practice" ? "Practice" : "Mock test")}</span>
              ) : null}
            </div>
            <Link className={`button button--compact button--primary ${styles.nextAction}`} href={next.href}>
              {next.action}
            </Link>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="home-courses" className="panel sec">
        <div className="sh">
          <h2 className="hi" id="home-courses">
            <Icon name="book" />
            My Courses
          </h2>
          <Link className="link" href="/student/explore">
            <Icon name="plus" /> Explore courses
          </Link>
        </div>
        {programmes.rows.length === 0 ? (
          <p className="muted">No courses yet. Your admin adds you to them.</p>
        ) : (
          <div className="course-list">
            {programmes.rows.map((row) => (
              <CourseRow key={row.id} row={row} />
            ))}
          </div>
        )}
        {programmes.pageCount > 1 ? (
          <p className="sec-more">
            <Link className="link" href="/student/programmes">
              All courses
            </Link>
          </p>
        ) : null}
      </section>

      {processes.length > 0 ? (
        <section aria-labelledby="home-ars" className="panel sec">
          <div className="sh">
            <h2 className="hi" id="home-ars">
              <Icon name="checklist" />
              Application Readiness
            </h2>
            <Link className="link" href="/student/ars">
              See all
            </Link>
          </div>
          <div className="vcols">
            {processes.map((process) => {
              const done = stepsDone(process);
              const total = process.rounds.length;
              const score = scoreByCourse.get(process.title);
              return (
                <Link href="/student/ars" key={process.courseId}>
                  <div className="ars-cell-head">
                    <b style={withLogo}>
                      <CollegeLogo size="lg" title={process.title} />
                      {process.title}
                    </b>
                    {score != null ? (
                      <span className="num">
                        {score}
                        <small> / 100</small>
                      </span>
                    ) : null}
                  </div>
                  <span className="pbar" role="img" aria-label={`${done} of ${total} rounds done`}>
                    <span className={`bar${total > 0 && done === total ? " done" : ""}`}>
                      <i style={{ width: `${total === 0 ? 0 : (done / total) * 100}%` }} />
                    </span>
                    <span className="xs muted nowrap">
                      {done} of {total}
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="home-practice" className="panel sec">
        <div className="sh">
          <h2 className="hi" id="home-practice">
            <Icon name="pencil" />
            Practice and Resources
          </h2>
        </div>
        <div className="vcols">
          <Tool cta="Open mock tests" href="/student/mocks" icon="test" label="Mock tests">
            {practice.lastMock ? (
              <MockGauge max={practice.lastMock.maxMarks} score={practice.lastMock.score} />
            ) : (
              <p className="small muted">You have not submitted a mock test yet.</p>
            )}
          </Tool>
          <Tool cta="See analytics" href="/student/analytics" icon="chart" label="Analytics">
            {rings.length > 0 ? (
              <SectionRings sections={rings} />
            ) : (
              <p className="small muted">Appears after your first scored mock.</p>
            )}
          </Tool>
          <Tool cta="Open library" href="/student/documents" icon="file" label="Documents">
            {practice.documents && practice.documents.total > 0 ? (
              <div className="tool-docs">
                <DocStack />
                <div className="tool-docs__note">
                  <p className="small tool-strong">
                    {practice.documents.total} {practice.documents.total === 1 ? "file" : "files"}
                  </p>
                  {practice.documents.latest ? <p className="xs muted">Latest: {practice.documents.latest}</p> : null}
                </div>
              </div>
            ) : (
              <p className="small muted">Nothing has been shared with you yet.</p>
            )}
          </Tool>
        </div>
      </section>
    </RoleShell>
  );
}
