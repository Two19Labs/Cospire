import { CopyButton } from "@/shared/ui";

// Getting question IDs out of the platform without copying them one by one,
// in v9's footer phrase: a disclosure that opens the box of IDs.
//
// The IDs are in the textarea, which is what makes this work with scripting off:
// the box can be selected and copied by hand, exactly as the Client does today
// out of a Google Doc. The button is the convenience on top.
export function CopyIds({
  hint,
  ids,
  label,
}: {
  hint?: string;
  ids: string;
  label: string;
}) {
  return (
    <details className="question-bank__copy">
      <summary>Copy these IDs</summary>
      <div className="question-bank__copy-body">
        <label className="field">
          <span className="field__label">{label}</span>
          <textarea aria-label={label} className="input input--area input--code" readOnly rows={3} value={ids} />
          {hint ? <span className="field__hint">{hint}</span> : null}
        </label>
        <div className="toolbar">
          <CopyButton label="Copy the IDs" text={ids} />
        </div>
      </div>
    </details>
  );
}
