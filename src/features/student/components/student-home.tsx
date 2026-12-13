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

import type { HomePractice } from "../queries/home-practice";

// The student's home (v9 "s-home"): a greeting, a row per course with its
// progress and a Resume or Start button, the application-readiness block when
// the student holds an ARS process, and a practice-and-resources block.
//
// Every figure is one the platform already stores. What v9 shows beyond that
// (the per-section accuracy rings, a "Next: Mock 02" line, and a "School" line) has no data behind it and is left out. The
// logo comes from the title (see CollegeLogo).

// India's hour decides the greeting, by fixed offset like every date here.
function greeting(now: Date): string {
  const hour = new Date(now.getTime() + 5.5 * 60 * 60 * 1000).getUTCHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

function longDate(now: Date): string {
  return new Date(now.getTime() + 5.5 * 60 * 60 * 1000).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    weekday: "long",
  });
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

export function StudentHome({
  practice,
  processes,
  profile,
  programmes,
  reports,
}: {
  practice: HomePractice;
  processes: StudentProcess[];
  profile: Profile;
  programmes: { pageCount: number; rows: StudentProgrammeRow[] };
  reports: StudentReportPage;
}) {
  const firstName = profile.name.trim().split(/\s+/)[0] || profile.name;
  const now = new Date();
  const scoreByCourse = new Map(reports.rows.map((row) => [row.courseTitle, row.overallScore]));

  return (
    <RoleShell
      actions={<p className="muted">{longDate(now)}</p>}
      heading={`${greeting(now)}, ${firstName}`}
      profile={profile}
      title="Home"
    >
      <section aria-labelledby="home-courses" className="panel sec">
        <div className="sh">
          <h2 className="hi" id="home-courses">
            <Icon name="book" />
            My courses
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
              Application readiness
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
            Practice and resources
          </h2>
        </div>
        <div className="vcols">
          <Tool cta="Open mock tests" href="/student/mocks" icon="test" label="Mock tests">
            {practice.lastMock ? (
              <>
                <p className="num">
                  {practice.lastMock.score}
                  <small>/{practice.lastMock.maxMarks}</small>
                </p>
                <p className="xs muted">In your last mock test</p>
              </>
            ) : (
              <p className="small muted">You have not submitted a mock test yet.</p>
            )}
          </Tool>
          <Tool cta="See analytics" href="/student/analytics" icon="chart" label="Analytics">
            {practice.accuracy !== null ? (
              <>
                <p className="num">
                  {Math.round(practice.accuracy * 100)}
                  <small>%</small>
                </p>
                <p className="xs muted">Overall accuracy</p>
              </>
            ) : (
              <p className="small muted">Appears after your first scored mock.</p>
            )}
          </Tool>
          <Tool cta="Open library" href="/student/documents" icon="file" label="Documents">
            {practice.documents && practice.documents.total > 0 ? (
              <>
                <p className="num">{practice.documents.total}</p>
                <p className="xs muted">{practice.documents.total === 1 ? "file" : "files"} shared with you</p>
              </>
            ) : (
              <p className="small muted">Nothing has been shared with you yet.</p>
            )}
          </Tool>
        </div>
      </section>
    </RoleShell>
  );
}
