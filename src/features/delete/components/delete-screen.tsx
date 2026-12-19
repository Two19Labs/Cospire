import Link from "next/link";

import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { SubmitButton } from "@/shared/ui";

import { deleteContentAction } from "../actions/delete-actions";
import type { DeletePreview } from "../queries/delete-preview";
import { describeAttached, describeDeletion, deleteTargets } from "../targets";

const errors: Record<string, string> = {
  name: "That is not the name. Type it exactly as it appears above.",
  linked: "This mock is linked to an ARS round, which would be left pointing at nothing. Unlink it on the round first.",
  missing: "It is not there any more. Somebody may have deleted it already.",
  failed: "The delete failed and nothing was removed.",
};

function sentenceCase(parts: string[]): string[] {
  return parts.map((part, index) =>
    index === 0 ? part.charAt(0).toUpperCase() + part.slice(1) : part,
  );
}

// Step two of the three deliberate steps (D54): exactly what will be removed,
// with real counts, and then the name typed out. The typed name is checked on
// the server and again in `public.delete_content`.
export function DeleteScreen({ error, preview, profile }: { error?: string; preview: DeletePreview; profile: Profile }) {
  const target = deleteTargets[preview.type];
  const parts = sentenceCase(describeDeletion(preview.type, preview.counts));
  const attached = describeAttached(preview.attachedTo);
  const kept =
    preview.type === "mock"
      ? "The questions themselves stay in the question bank, and the record of any past rescore stays with them."
      : preview.type === "module"
        ? "Videos, documents and mocks stay in their own libraries. The courses it was attached to stay, without it."
      : preview.type === "programme"
        ? "Videos, documents and mocks stay in their own libraries."
        : null;

  return (
    <RoleShell
      back={{ href: target.detailHref(preview.id), label: preview.label }}
      description="This cannot be undone."
      heading={`Delete ${preview.label}?`}
      profile={profile}
      title={`Delete ${target.noun}`}
    >
      <section className="card admin-delete">
        <p className="k">Deleting removes</p>
        <ul className="admin-delete__list">
          {parts.map((part) => (
            <li key={part}>{part}</li>
          ))}
        </ul>
        {kept ? <p className="callout moss">{kept}</p> : null}
        {attached || preview.blockedBy !== null || (error && errors[error]) ? (
          <div className="admin-delete__notices">
            {attached ? <p className="notice notice--error">{attached}. Deleting removes it from every one of them.</p> : null}
            {preview.blockedBy !== null ? (
              <p className="notice notice--error">
                Linked to the ARS {preview.blockedRounds.length === 1 ? "round " : "rounds "}
                {preview.blockedRounds.length > 0
                  ? preview.blockedRounds.map((round, index) => (
                      <span key={round.id}>
                        {index > 0 ? ", " : null}
                        <Link href={`/admin/ars/${round.courseId}/rounds/${round.id}`}>{round.name}</Link>
                      </span>
                    ))
                  : preview.blockedBy}
                . Unlink it there first, then this can be deleted.
              </p>
            ) : null}
            {error && errors[error] ? <p className="notice notice--error">{errors[error]}</p> : null}
          </div>
        ) : null}

        <form action={deleteContentAction} className="admin-delete__form">
          <input name="type" type="hidden" value={preview.type} />
          <input name="id" type="hidden" value={preview.id} />
          <label className="field">
            <span className="field__label">Type {preview.label} to confirm</span>
            <input autoComplete="off" className="input" maxLength={300} name="confirmName" required />
          </label>
          <div className="form-actions">
            <Link className="button button--ghost" href={target.detailHref(preview.id)}>
              Keep it
            </Link>
            {preview.blockedBy === null ? (
              <SubmitButton pendingLabel="Deleting…" variant="danger">
                Delete {target.noun}
              </SubmitButton>
            ) : null}
          </div>
        </form>
      </section>
    </RoleShell>
  );
}
