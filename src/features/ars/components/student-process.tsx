import Link from "next/link";
import { ScrollPanel } from "@/shared/ui/scroll-panel";

import type { StudentReportRow } from "@/features/ars-report/queries/list-reports";
import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { CollegeLogo, DeskDrawing, EmptyState, withLogo } from "@/shared/ui";

import type { ProcessRound, RoundState, StudentProcess } from "../queries/student-process";

// The screen the founder described most concretely on 2026-09-16: "the student
// will see that the next step is, let's say, an interview or a group discussion.
// There are these five steps, and here are the dates, or here are the deadlines
// for it."
//
// It existed in no plan until 2026-09-18, which is why it is here rather than
// only a per-round answer page.

const stateLabels: Record<RoundState, string> = {
  done: "Done",
  locked: "Earlier step first",
  not_open: "Not open yet",
  open: "Your turn",
  reviewed: "Reviewed",
  waiting: "With your mentor",
};

function formatDay(value: string | null): string | null {
  if (!value) return null;
  // Rendered in IST, computed by fixed offset rather than an Intl time-zone
  // lookup: a runtime with trimmed ICU data falls back to UTC while still
  // printing "IST", which is a wrong answer that looks right. Same reasoning as
  // the document watermark.
  const shifted = new Date(new Date(value).getTime() + 5.5 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

const shortMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// A date as v9 prints it on the process card ("5th Dec ’26"), in IST by the same
// fixed offset as formatDay.
function formatShortDay(value: string | null): string | null {
  if (!value) return null;
  const shifted = new Date(new Date(value).getTime() + 5.5 * 60 * 60 * 1000);
  const day = shifted.getUTCDate();
  const rest = day % 100;
  const suffix = rest >= 11 && rest <= 13 ? "th" : day % 10 === 1 ? "st" : day % 10 === 2 ? "nd" : day % 10 === 3 ? "rd" : "th";
  const year = String(shifted.getUTCFullYear()).slice(-2);
  return `${day}${suffix} ${shortMonths[shifted.getUTCMonth()]} ’${year}`;
}

// The one line under a process's name (v9's ".meta"): the date of the round the
// student is on, or the opening date of the next one. Falls back to progress
// when we hold no date for either.
function summaryWhen(process: StudentProcess): string {
  const next = process.rounds.find((round) => round.state === "open")
    ?? process.rounds.find((round) => round.state === "not_open");
  if (next) {
    const due = formatShortDay(next.dueAt);
    const opens = formatShortDay(next.opensAt);
    if (next.state === "not_open") {
      if (opens) return `Opens ${opens}`;
      if (due) return `Due ${due}`;
    } else {
      if (due) return `Due ${due}`;
      if (opens) return `Opens ${opens}`;
    }
    return `Next: ${next.name}`;
  }
  const done = process.rounds.filter(isDone).length;
  return `${done} of ${process.rounds.length} rounds done`;
}

// An aptitude round linked to a mock test: the test's name and a way into it,
// or, when the mock has not been granted to this student, a plain sentence
// rather than a link that would only 404.
function MockTestLine({ mock }: { mock: ProcessRound["mock"] & object }) {
  if (!mock.available) {
    return <p className="muted">Your admin has not opened this test for you yet.</p>;
  }
  const latest = mock.latest;
  return (
    <p className="muted">
      Mock test: <strong>{mock.title}</strong>
      {latest
        ? latest.status === "in_progress"
          ? " · attempt in progress"
          : ` · submitted${latest.score === null ? ", being scored" : `, score ${latest.score}`}`
        : " · not started"}
    </p>
  );
}

const stateTone: Record<RoundState, string> = {
  done: "moss",
  locked: "muted",
  not_open: "muted",
  open: "sky",
  reviewed: "moss",
  waiting: "ashoka",
};

const isDone = (round: ProcessRound) => round.state === "waiting" || round.state === "reviewed" || round.state === "done";

// What a round says it is, without inventing anything v9 shows and we do not
// store (a kind such as "Written round" or a mentor's note).
function roundLine(round: ProcessRound): string {
  const opens = formatDay(round.opensAt);
  const due = formatDay(round.dueAt);
  const kind = round.mock ? "A timed test" : round.submissionMode === "offline" ? "Happens off the platform" : null;
  return [kind, opens ? `opens ${opens}` : null, due ? `due ${due}` : null, round.isLate ? "submitted late" : null]
    .filter(Boolean)
    .join(" · ");
}

function RoundAction({ round }: { round: ProcessRound }) {
  const mock = round.submissionMode === "offline" ? round.mock : null;
  if (mock) {
    return mock.available ? (
      <Link className="button button--compact button--secondary" href={`/student/mocks/${mock.id}`}>
        {mock.latest?.status === "in_progress" ? "Continue the test" : mock.latest ? "View the test" : "Take the test"}
      </Link>
    ) : null;
  }
  if (round.submissionMode === "offline") return null;
  return round.state === "open" ? (
    <Link className="button button--compact button--primary" href={`/student/ars/${round.id}?panel=round`}>
      {round.started ? "Continue writing" : "Start"}
      <Icon name="arrow" />
    </Link>
  ) : (
    <Link className="button button--compact button--secondary" href={`/student/ars/${round.id}`}>
      View
    </Link>
  );
}

// One round in a process's timeline (v9 ".tl"): a node, the name and status,
// the dates, and the way in when there is one. The round the student is on
// carries its hint and button in a sunk tile, as v9 does.
function RoundItem({ current, round }: { current: boolean; round: ProcessRound }) {
  const mock = round.submissionMode === "offline" ? round.mock : null;
  const label = mock && !mock.available ? "Not open yet" : round.submissionMode === "offline" && !mock ? "Scheduled" : stateLabels[round.state];
  const line = roundLine(round);
  const action = mock || round.submissionMode !== "offline" ? <RoundAction round={round} /> : null;
  return (
    <li className={isDone(round) ? "d" : current ? "n" : ""}>
      <span aria-hidden="true" className="nd">
        {isDone(round) ? <Icon name="check" /> : null}
      </span>
      <div className="tl__head">
        <h3>{round.name}</h3>
        <span className={`pill ${stateTone[round.state]}`}>{label}</span>
      </div>
      {line ? <p className="small muted">{line}</p> : null}
      {current ? (
        mock || action ? (
          <div className="tile">
            {mock ? <MockTestLine mock={mock} /> : null}
            {action ? <div className="tl__action">{action}</div> : null}
          </div>
        ) : null
      ) : (
        <>
          {mock ? <MockTestLine mock={mock} /> : null}
          {action ? <div className="tl__action">{action}</div> : null}
        </>
      )}
    </li>
  );
}

const chevron = (
  <svg aria-hidden="true" className="icon chev" focusable="false" viewBox="0 0 24 24">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

// Application readiness (v9 "s-ars"): a card per process, one line of dots for
// its rounds, the released score when there is one, opening to the full
// timeline. v9 also has a per-process page ("Open full journey"); the
// timeline here is that journey, on the same screen.
export function StudentProcesses({
  processes,
  profile,
  reports,
}: {
  processes: StudentProcess[];
  profile: Profile;
  reports: StudentReportRow[];
}) {
  const otherReports = reports.filter((row) => !processes.some((process) => process.title === row.courseTitle));
  return (
    <RoleShell profile={profile} title="Application readiness">
      {processes.length === 0 ? (
        <EmptyState
          art={<DeskDrawing />}
          description="When your mentor sets up an application readiness process for you, its steps and dates appear here."
          title="No process yet."
        />
      ) : (
        <ScrollPanel label="Application readiness processes">
          <div className="stack">
            {processes.map((process) => {
              const next = process.rounds.find((round) => round.state === "open");
              const report = reports.find((row) => row.courseTitle === process.title);
              return (
                <details className="card ars-x" key={process.courseId}>
                  <summary>
                    <div>
                      <h2 style={withLogo}>
                        <CollegeLogo size="sm" title={process.title} />
                        {process.title}
                      </h2>
                      <p className="meta ars-next">
                        <span>
                          <Icon name="clock" />
                          {summaryWhen(process)}
                        </span>
                      </p>
                    </div>
                    <ol aria-label="Rounds" className="steps">
                      {process.rounds.map((round) => (
                        <li className={isDone(round) ? "d" : round === next ? "n" : ""} key={round.id}>
                          <i />
                          <span>{round.name}</span>
                        </li>
                      ))}
                    </ol>
                    <div className="ars-score">
                      {report && report.overallScore !== null ? (
                        <p className="num">
                          {report.overallScore}
                          <small> / 100</small>
                        </p>
                      ) : (
                        <p className="xs muted">No score yet</p>
                      )}
                    </div>
                    {chevron}
                  </summary>
                  <div className={`ars-x__body${report ? " ars-x__body--split" : ""}`}>
                    <ol className="tl">
                      {process.rounds.map((round) => (
                        <RoundItem current={round === next} key={round.id} round={round} />
                      ))}
                    </ol>
                    {report ? (
                      <div className="ars-x__actions">
                        <Link className="button button--secondary button--compact" href={`/student/reports/${report.reportId}`}>
                          Read the readiness report
                        </Link>
                      </div>
                    ) : null}
                  </div>
                </details>
              );
            })}
          </div>
        </ScrollPanel>
      )}
      {/* A released report whose process is not listed above (the course was
          taken off the student) must still be readable. */}
      {otherReports.length ? (
        <section className="sec">
          <div className="sh">
            <h2>Readiness reports</h2>
          </div>
          <ScrollPanel label="Readiness reports">
            <div className="card flush">
              {otherReports.map((row) => (
                <Link className="row" href={`/student/reports/${row.reportId}`} key={row.reportId}>
                  <div className="grow">
                    <span className="t">{row.courseTitle}</span>
                    <span className="s">Released {row.releasedAt.slice(0, 10)}</span>
                  </div>
                  {row.overallScore !== null ? (
                    <span className="num">
                      {row.overallScore}
                      <small> / 100</small>
                    </span>
                  ) : null}
                  <span aria-hidden="true" className="go">
                    <Icon name="arrow" />
                  </span>
                </Link>
              ))}
            </div>
          </ScrollPanel>
        </section>
      ) : null}
    </RoleShell>
  );
}
