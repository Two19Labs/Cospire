import Link from "next/link";

import type { Profile } from "@/features/auth/types";
import { formatDate } from "@/features/mentor/format";
import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { markSubmissionReviewedAction } from "../actions/review-actions";
import type { MentorSubmissionDetail, ReviewAnswer } from "../queries/mentor-submissions";
import { CollegeLogo, SubmitButton, withLogo } from "@/shared/ui";

function upload(value: unknown): { originalName: string; storagePath: string } | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const item = value as Record<string, unknown>;
  return typeof item.storagePath === "string" && typeof item.originalName === "string"
    ? { storagePath: item.storagePath, originalName: item.originalName } : null;
}

async function Answer({ answer }: { answer: ReviewAnswer }) {
  const file = upload(answer.value);
  if (file) {
    const supabase = await createServerSupabaseClient();
    const { data } = await supabase.storage.from("ars-uploads").createSignedUrl(file.storagePath, 300, { download: file.originalName });
    return <p>{data?.signedUrl ? <a href={data.signedUrl}>{file.originalName}</a> : "File unavailable"}</p>;
  }
  if (typeof answer.value === "object" && answer.value !== null) {
    return <ul>{Object.entries(answer.value as Record<string, unknown>).map(([key, value]) => <li key={key}><strong>{key}:</strong> {String(value)}</li>)}</ul>;
  }
  return <p className="review-answer__value">{typeof answer.value === "boolean" ? (answer.value ? "Yes" : "No") : String(answer.value)}</p>;
}

// The student's answers, files as five-minute signed links. Shared with the
// admin's read-only view of the same submission.
export function SubmissionAnswers({ answers }: { answers: ReviewAnswer[] }) {
  return (
    <div className="review-answers">
      {answers.length ? answers.map((answer) => <article className="review-answer" key={answer.field.key}><h3>{answer.field.label}</h3><Answer answer={answer} /></article>) : <p className="muted">This off-platform round was recorded as completed; it has no student answers.</p>}
    </div>
  );
}

// One submission as v9's inbox draws it: where it came from, what the student
// wrote, and the one action. Used in the inbox's right pane and, on its own
// page, by /mentor/ars/[id]. `from` tells the action where to land afterwards;
// `previousHref` and `nextKey` drive v9's Previous / next-item flow in the inbox.
export function SubmissionReview({
  error,
  from,
  nextKey,
  notice,
  previousHref,
  submission,
}: {
  error?: string;
  from?: "inbox";
  nextKey?: string | null;
  notice?: string;
  previousHref?: string;
  submission: MentorSubmissionDetail;
}) {
  const inInbox = from === "inbox";
  return (
    <article className="card mx-review">
      <div className="mx-review__head">
        <div>
          <p className="k" style={withLogo}>
            <CollegeLogo size="sm" title={submission.courseTitle} />
            {submission.courseTitle}
          </p>
          <h2>{submission.studentName}: {submission.roundName}</h2>
          <p className="muted">
            Handed in {formatDate(submission.submittedAt)}
            {inInbox ? "" : ` · attempt ${submission.attemptNo}`}
            {submission.isLate ? " · after the due date" : ""}
          </p>
        </div>
        <div className="mx-review__tags">
          {!inInbox && submission.isLate ? <span className="pill clay">Late</span> : null}
          {!inInbox ? <span className={`pill ${submission.status === "submitted" ? "sky" : "moss"}`}>{submission.status === "submitted" ? "Waiting for you" : "Reviewed"}</span> : null}
          <Link className="button button--ghost button--compact" href={`/mentor/students/${submission.studentId}`}>Open profile</Link>
        </div>
      </div>
      {notice === "reviewed" ? <p className="notice notice--success">Submission marked as reviewed.</p> : null}
      {error ? <p className="notice notice--error">The review could not be saved. Please try again.</p> : null}
      <SubmissionAnswers answers={submission.answers} />
      <div className="mx-review__foot">
        {submission.status === "submitted" ? (
          <>
            {previousHref ? <Link className="button button--ghost button--compact" href={previousHref}>Previous</Link> : null}
            <form action={markSubmissionReviewedAction}>
              <input name="submissionId" type="hidden" value={submission.id} />
              {from ? <input name="from" type="hidden" value={from} /> : null}
              {inInbox && nextKey ? <input name="next" type="hidden" value={nextKey} /> : null}
              <SubmitButton variant="primary" pendingLabel="Saving…">
                {inInbox ? "Mark reviewed, next" : "Mark reviewed"}
                {inInbox ? <Icon name="arrow" /> : null}
              </SubmitButton>
            </form>
          </>
        ) : <p className="muted">Reviewed {formatDate(submission.reviewedAt)}</p>}
      </div>
    </article>
  );
}

export function MentorReviewDetail({ profile, submission, notice, error }: { profile: Profile; submission: MentorSubmissionDetail; notice?: string; error?: string }) {
  return (
    <RoleShell back={{ href: "/mentor", label: "Inbox" }} profile={profile} title="Review submission">
      <div className="mx">
        <SubmissionReview error={error} notice={notice} submission={submission} />
      </div>
    </RoleShell>
  );
}
