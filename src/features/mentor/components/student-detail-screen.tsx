import Link from "next/link";
import { Icon } from "@/features/auth/components/icon";
import { ScrollPanel } from "@/shared/ui/scroll-panel";

import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { CollegeLogo, Tabs, collegeKey, withLogo } from "@/shared/ui";

import { formatDate } from "../format";
import type { Journey, JourneyRound, StudentDetail } from "../queries/students";

const statusPill: Record<NonNullable<JourneyRound["status"]>, { label: string; tone: string }> = {
  draft: { label: "In progress", tone: "muted" },
  reviewed: { label: "Reviewed", tone: "moss" },
  submitted: { label: "Waiting for you", tone: "sky" },
};

// v9's horizontal round strip. The rounds before the first unfinished one are
// done; that first unfinished one is where the student is now.
function JourneyCard({ journey }: { journey: Journey }) {
  const total = journey.rounds.length;
  const done = journey.rounds.filter((round) => round.status === "reviewed").length;
  const current = journey.rounds.findIndex((round) => round.status !== "reviewed");
  return (
    <section className="card mx-journey">
      <b className="mx-journey__name" style={withLogo}>
        <CollegeLogo size="sm" title={journey.title} />
        {journey.title}
      </b>
      {total ? (
        <ol className="mx-rounds">
          {journey.rounds.map((round, index) => {
            const state = round.status === "reviewed" ? "is-done" : index === current ? "is-current" : undefined;
            return <li className={state} key={round.roundId}><i />{round.name}</li>;
          })}
        </ol>
      ) : <p className="muted">This process has no rounds yet.</p>}
      <div className="mx-journey__meta">
        {journey.reportId ? (
          <Link href={`/mentor/reports/${journey.reportId}`}>{journey.reportStage === "released" ? "View report" : "Continue report"}</Link>
        ) : journey.runCompleted ? <span className="mx-sub">All rounds done. No report yet.</span> : null}
        <span className="mx-sub">{done} of {total} rounds</span>
      </div>
    </section>
  );
}

function OverviewPane({ student }: { student: StudentDetail }) {
  const itemsDone = student.courses.reduce((sum, course) => sum + course.itemsDone, 0);
  const lastMock = student.attempts[0];
  return (
    <div className="mx stack">
      {student.journeys.length ? student.journeys.map((journey) => <JourneyCard journey={journey} key={journey.courseId} />) : (
        <section className="card"><p className="muted">This student has no ARS process yet.</p></section>
      )}

      <section className="g3">
        <div className="card mx-kpi">
          <p className="num">{itemsDone}</p>
          <p className="mx-kpi__label">Items completed</p>
          <p className="mx-kpi__sub">{student.courses.length} {student.courses.length === 1 ? "course" : "courses"}</p>
        </div>
        <div className="card mx-kpi">
          <p className="num">{lastMock ? lastMock.score ?? "—" : "—"}</p>
          <p className="mx-kpi__label">{lastMock ? "In last mock test" : "No mocks yet"}</p>
          {lastMock ? <p className="mx-kpi__sub">{formatDate(lastMock.submittedAt)}{lastMock.proctored ? "" : " · unproctored"}</p> : null}
        </div>
        <div className="card mx-kpi">
          <p className="num">{student.attempts.length}</p>
          <p className="mx-kpi__label">Mock tests taken</p>
          <p className="mx-kpi__sub">Submitted attempts</p>
        </div>
      </section>

      <section>
        <div className="sh">
          <h2 className="titled"><Icon name="test" />Mock results</h2>
          <Link href="/mentor/analytics">All student results</Link>
        </div>
        <div className="card flush">
          {student.attempts.length === 0 ? <p className="muted" style={{ padding: "1.25rem 0" }}>No submitted mock yet.</p> : student.attempts.map((attempt) => (
            <Link className="row" href={`/mentor/analytics/attempts/${attempt.id}`} key={attempt.id}>
              <span className="grow">
                <span className="t">{attempt.mockTitle}</span>
                <span className="s">{formatDate(attempt.submittedAt)}</span>
              </span>
              {attempt.proctored ? null : <span className="pill clay">Unproctored</span>}
              <b>{attempt.score ?? "Awaiting score"}</b>
            </Link>
          ))}
        </div>
      </section>

      {student.courses.length ? (
        <section>
          <div className="sh"><h2 className="titled"><Icon name="book" />Courses</h2></div>
          <div className="card flush">
            {student.courses.map((course) => (
              <div className="row" key={course.id}>
                <CollegeLogo size="sm" title={course.title} />
                <span className="grow"><span className="t">{course.title}</span></span>
                <span className="muted">{course.itemsDone} {course.itemsDone === 1 ? "item" : "items"} completed</span>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function SubmissionsPane({ student }: { student: StudentDetail }) {
  const rows = student.journeys.flatMap((journey) => journey.rounds
    .filter((round) => round.submissionId !== null)
    .map((round) => ({ journey, round })));
  if (rows.length === 0) return <section className="card"><p className="muted">No submissions yet.</p></section>;
  return (
    <div className="card flush">
      {rows.map(({ journey, round }) => {
        const pill = statusPill[round.status ?? "submitted"];
        return (
          <Link className="row" href={`/mentor/ars/${round.submissionId}`} key={round.submissionId}>
            <CollegeLogo size="sm" title={journey.title} />
            <span className="grow">
              <span className="t">{round.name}</span>
              <span className="s">{journey.title}</span>
            </span>
            {round.late ? <span className="pill clay">Late</span> : null}
            <span className={`pill ${pill.tone}`}>{pill.label}</span>
          </Link>
        );
      })}
    </div>
  );
}

// v9 m-student: one student, composed from what the platform already holds.
// Overview and Submissions are the two panes we have data for; there is no
// private-notes store. Their analytics live under /mentor/analytics, so this
// links there rather than drawing them a second time.
export function StudentDetailScreen({ profile, student, tab }: { profile: Profile; student: StudentDetail; tab?: string }) {
  const colleges = new Set(student.journeys.map((journey) => collegeKey(journey.title) ?? journey.title)).size;
  const description = [student.email, colleges ? `applying to ${colleges} ${colleges === 1 ? "college" : "colleges"}` : null].filter(Boolean).join(" · ");
  return (
    <RoleShell
      back={{ href: "/mentor/students", label: "My students" }}
      description={description}
      heading={student.name}
      profile={profile}
      title="Student"
    >
      <div className="mx">
        <Tabs
          initial={tab}
          label="Student sections"
          tabs={[
            { content: <OverviewPane student={student} />, key: "overview", label: "Overview" },
            { content: student.journeys.reduce((total, journey) => total + journey.rounds.length, 0) > 15 ? <ScrollPanel label="Student submissions"><SubmissionsPane student={student} /></ScrollPanel> : <SubmissionsPane student={student} />, key: "submissions", label: "Submissions" },
          ]}
        />
      </div>
    </RoleShell>
  );
}
