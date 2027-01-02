import Link from "next/link";

import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";

import { SavedLayerExit } from "./saved-layer-exit";
import { RoundSteps } from "./round-steps";
import type { RoundForStudent } from "../queries/student-process";
import { Icon } from "@/features/auth/components/icon";
import { SummaryCard } from "@/shared/ui/summary-card";
import { CollegeLogo, EmptyState, SentDrawing, WorkPopup } from "@/shared/ui";

// One student route rendering whichever shape the round declares, per the ARS
// design: `submission_mode` plus `config` describe the form, and this walks it.
// Adding a round is data entry, not a new screen.
//
const shortMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// A date as v9 prints it under a round's heading ("5th Dec ’26"), in IST by the
// same fixed offset the server uses.
function formatShortDay(value: string | null): string | null {
  if (!value) return null;
  const shifted = new Date(new Date(value).getTime() + 5.5 * 60 * 60 * 1000);
  const day = shifted.getUTCDate();
  const rest = day % 100;
  const suffix = rest >= 11 && rest <= 13 ? "th" : day % 10 === 1 ? "st" : day % 10 === 2 ? "nd" : day % 10 === 3 ? "rd" : "th";
  const year = String(shifted.getUTCFullYear()).slice(-2);
  return `${day}${suffix} ${shortMonths[shifted.getUTCMonth()]} ’${year}`;
}

export function RoundForm({
  panel,
  profile,
  round,
  stepIndex,
}: {
  panel: string | undefined;
  profile: Profile;
  round: RoundForStudent;
  stepIndex: number;
}) {
  const locked = round.status === "submitted" || round.status === "reviewed";

  return (
    <RoleShell
      back={{ href: "/student/ars", label: round.courseTitle }}
      description={
        <span className="meta">
          <span>
            <CollegeLogo size="sm" title={round.courseTitle} />
            {round.courseTitle}
          </span>
          {round.dueAt ? (
            <span>
              <Icon name="cal" />
              due {formatShortDay(round.dueAt)}
            </span>
          ) : null}
        </span>
      }
      profile={profile}
      title={round.name}
    >
      <SavedLayerExit clear={["panel", "step"]} complete={locked && panel === "round"} focusId="round-complete" message="Round handed in" />
      {round.submissionMode === "offline" ? (
        <section className="card round-card">
          <h2>{round.name}</h2>
          <p className="muted">
            This step happens off the platform. Your mentor will confirm the arrangements and
            record the outcome here afterwards.
          </p>
        </section>
      ) : locked ? (
        <EmptyState
          art={<SentDrawing />}
          description={
            <>
              {round.status === "reviewed" ? "Your mentor has reviewed this." : "Your mentor will review this."}
              {round.isLate ? " It was submitted after the deadline." : ""}
            </>
          }
          title="Handed in"
        >
          <Link className="button button--primary" href="/student/ars" id="round-complete">
            Back to your journey
          </Link>
        </EmptyState>
      ) : !round.spec ? (
        <section className="card round-card">
          <h2>Nothing to fill in</h2>
          <p className="muted">This round has no questions set up yet.</p>
        </section>
      ) : (
        <>
          <SummaryCard
            icon={<Icon name="pencil" />}
            edit={{ kind: "work", label: round.status === "draft" ? "Continue" : "Open round", panel: "round" }}
            lines={[round.status === "draft" ? "Draft" : "Ready to start"]}
            title={round.name}
          />
          <WorkPopup current={panel} name="round" title={round.name}>
            <RoundSteps
              initialStep={stepIndex}
              roundId={round.roundId}
              answer={round.answer}
              steps={round.spec.steps}
            />
          </WorkPopup>
        </>
      )}
    </RoleShell>
  );
}
