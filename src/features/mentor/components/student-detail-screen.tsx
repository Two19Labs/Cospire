import Link from "next/link";

import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { CollegeLogo, withLogo } from "@/shared/ui";

import { formatDate } from "../format";
import type { Journey, JourneyRound, StudentDetail } from "../queries/students";

const roundPill: Record<NonNullable<JourneyRound["status"]> | "none", { label: string; tone: string }> = {
  draft: { label: "Started", tone: "muted" },
  none: { label: "Not started", tone: "muted" },
  reviewed: { label: "Reviewed", tone: "moss" },
  submitted: { label: "Waiting for you", tone: "sky" },
};

function JourneyCard({ journey }: { journey: Journey }) {
  return (
    <section className="card">
      <div className="sh">
        <h2 style={withLogo}>
          <CollegeLogo size="sm" title={journey.title} />
          {journey.title}
        </h2>
        {journey.reportId ? (
          <Link href={`/mentor/reports/${journey.reportId}`}>{journey.reportStage === "released" ? "View the report" : "Continue the report"}</Link>
        ) : journey.runCompleted ? <p>All rounds done. No report yet.</p> : null}
      </div>
      {journey.rounds.length === 0 ? <p className="muted">This process has no rounds yet.</p> : (
        <ol className="mx-steps">
          {journey.rounds.map((round) => {
            const pill = roundPill[round.status ?? "none"];
            return (
              <li className={round.status === "reviewed" ? "is-done" : undefined} key={round.roundId}>
                <span className="mx-steps__name">{round.name}</span>
                {round.late ? <span className="pill clay">Late</span> : null}
                <span className={`pill ${pill.tone}`}>{pill.label}</span>
                {round.submissionId ? <Link href={`/mentor/ars/${round.submissionId}`}>Open</Link> : null}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

// v9 m-student: one student, composed from what the platform already holds.
// Their analytics live under /mentor/analytics, so this links there rather
// than drawing them a second time. No private notes: nothing stores them.
export function StudentDetailScreen({ profile, student }: { profile: Profile; student: StudentDetail }) {
  const itemsDone = student.courses.reduce((sum, course) => sum + course.itemsDone, 0);
  return (
    <RoleShell
      back={{ href: "/mentor/students", label: "My students" }}
      description={student.email}
      heading={student.name}
      profile={profile}
      title="Student"
    >
      <div className="mx stack">
        <section className="g3">
          <div className="stat"><p className="k">Courses</p><p className="num">{student.courses.length}</p></div>
          <div className="stat"><p className="k">Items completed</p><p className="num">{itemsDone}</p></div>
          <div className="stat"><p className="k">Mocks sat</p><p className="num">{student.attempts.length}</p></div>
        </section>

        {student.journeys.length ? student.journeys.map((journey) => <JourneyCard journey={journey} key={journey.courseId} />) : (
          <section className="card"><p className="muted">This student has no ARS process yet.</p></section>
        )}

        <section>
          <div className="sh">
            <h2>Mock results</h2>
            <Link href="/mentor/analytics">All student results</Link>
          </div>
          <div className="card flush">
            {student.attempts.length === 0 ? <p className="muted" style={{ padding: "1.25rem 0" }}>No submitted mock yet.</p> : student.attempts.map((attempt) => (
              <Link className="row" href={`/mentor/analytics/attempts/${attempt.id}`} key={attempt.id}>
                <span className="grow">
                  <span className="t">Mock attempt</span>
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
            <div className="sh"><h2>Courses</h2></div>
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
    </RoleShell>
  );
}
