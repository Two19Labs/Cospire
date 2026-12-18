import type { MockEditorValue } from "../queries/mock-builder";

export function MockSettingsFields({ sectional = false, value }: { sectional?: boolean; value?: MockEditorValue }) {
  const sectionMarks = value?.sections[0]?.marks;
  const marks = value && value.sections.every((section) => section.marks === sectionMarks) ? sectionMarks : null;

  return (
    <>
      <label className="field"><span className="field__label">Title</span><input className="input" defaultValue={value?.title} maxLength={160} name="title" required /></label>
      <label className="field">
        <span className="field__label">Duration (minutes)</span>
        <input className="input" defaultValue={value?.durationMinutes ?? 120} min={1} max={1440} name="durationMinutes" readOnly={sectional} required type="number" />
        {sectional ? <span className="field__hint">Change the duration in Section timing.</span> : null}
      </label>
      <label className="field"><span className="field__label">Attempts allowed</span><input className="input" defaultValue={value?.maxAttempts ?? 1} min={1} max={100} name="maxAttempts" required type="number" /></label>
      <label className="field"><span className="field__label">Marks per correct answer</span><input className="input" defaultValue={marks ?? (value ? "" : 1)} min={0.01} max={100} name="marks" placeholder="Each question's own" step="0.01" type="number" /><span className="field__hint">Individual section overrides take precedence.</span></label>
      <label className="field"><span className="field__label">Penalty per wrong answer</span><input className="input" defaultValue={value?.negativeMarking ?? "0.33"} min={0} max={100} name="negativeMarking" step="0.01" required type="number" /></label>
      <label className="field"><span className="field__label">Instructions</span><textarea className="input input--area" defaultValue={value?.instructions} maxLength={20000} name="instructions" rows={3} /></label>
      <details>
        <summary>More settings</summary>
        <fieldset className="field">
          <legend className="field__label">Penalty applies to</legend>
          {[["mcq", "Single-correct MCQ"], ["mcq_multi", "Multiple-correct MCQ"], ["numerical", "Numerical"]].map(([type, label]) => (
            <label className="mock-toggle" key={type}><input defaultChecked={value ? value.negativeMarkingTypes.includes(type) : type !== "numerical"} name={`negative_${type}`} type="checkbox" />{label}</label>
          ))}
        </fieldset>
        <div className="field">
          <label className="mock-toggle"><input defaultChecked={value?.proctoringEnabled ?? true} name="proctoringEnabled" type="checkbox" />Proctoring on</label>
          <label className="mock-toggle"><input defaultChecked={value?.allowMobile ?? true} name="allowMobile" type="checkbox" />Allow phones</label>
          <span className="field__hint">Phone attempts are always unproctored.</span>
        </div>
      </details>
    </>
  );
}
