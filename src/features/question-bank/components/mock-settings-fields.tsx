import type { MockEditorValue } from "../queries/mock-builder";
import styles from "./mock-settings.module.css";

// The mock editor's and New mock's settings form, laid out like the import's
// settings step (D9, row 5): "The mock" and "Timing" cards, rare options under
// More settings. Field names are the server action's; timing type is changed in
// the Section timing panel, so that choice is shown read-only here.

export function MockSettingsFields({ sectional = false, topicTest = false, value }: { sectional?: boolean; topicTest?: boolean; value?: MockEditorValue }) {
  const sectionMarks = value?.sections[0]?.marks;
  const marks = value && value.sections.every((section) => section.marks === sectionMarks) ? sectionMarks : null;
  const isTopicTest = topicTest || value?.isTopicTest === true;

  return (
    <div className={styles.grid}>
      <section className={styles.card}>
        <h4 className={styles.cardTitle}>{isTopicTest ? "The topic test" : "The mock"}</h4>
        <label className="field">
          <span className="field__label">Title</span>
          <input className="input" defaultValue={value?.title} maxLength={160} name="title" required />
        </label>
        <div className={styles.two}>
          <label className="field">
            <span className="field__label">Attempts allowed</span>
            <input className="input" defaultValue={value?.maxAttempts ?? 1} min={1} max={100} name="maxAttempts" required type="number" />
          </label>
          <label className="field">
            <span className="field__label">Penalty per wrong answer</span>
            <input className="input" defaultValue={value?.negativeMarking ?? "0.33"} min={0} max={100} name="negativeMarking" step="0.01" required type="number" />
          </label>
        </div>
        <label className="field">
          <span className="field__label">Marks per correct answer</span>
          <input className="input" defaultValue={marks ?? (value ? "" : 1)} min={0.01} max={100} name="marks" placeholder="Each question's own" step="0.01" type="number" />
          <span className="field__hint">Individual section overrides take precedence.</span>
        </label>
        <details className={styles.more}>
          <summary>More settings</summary>
          <div className={styles.moreBody}>
            <fieldset className={styles.fieldset}>
              <legend className="field__label">Penalty applies to</legend>
              <div className={styles.checks}>
                {[["mcq", "Single-correct MCQ"], ["mcq_multi", "Multiple-correct MCQ"], ["numerical", "Numerical"]].map(([type, label]) => (
                  <label className="mock-toggle" key={type}>
                    <input defaultChecked={value ? value.negativeMarkingTypes.includes(type) : type !== "numerical"} name={`negative_${type}`} type="checkbox" />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className={styles.checks}>
              {isTopicTest ? (
                <span className="field__hint">Topic tests are never proctored.</span>
              ) : (
                <label className="mock-toggle">
                  <input defaultChecked={value?.proctoringEnabled ?? true} name="proctoringEnabled" type="checkbox" />
                  Proctoring on
                </label>
              )}
              <label className="mock-toggle">
                <input defaultChecked={value?.allowMobile ?? true} name="allowMobile" type="checkbox" />
                Allow phones
              </label>
              <span className="field__hint">Phone attempts are always unproctored.</span>
            </div>
            <label className="field">
              <span className="field__label">Instructions</span>
              <textarea className="input input--area" defaultValue={value?.instructions} maxLength={20000} name="instructions" rows={3} />
            </label>
          </div>
        </details>
      </section>

      <section className={styles.card}>
        <h4 className={styles.cardTitle}>Timing</h4>
        {isTopicTest ? (
          <p className={styles.hint}>No timer is shown. One section; students can move between the questions freely.</p>
        ) : (
          <>
            <fieldset className={styles.timerChoice}>
              <legend className="field__label">Timer</legend>
              <div className={styles.segmented}>
                <label className={styles.segment}>
                  <input defaultChecked={!sectional} disabled name="mock-settings-timer" type="radio" />
                  One overall timer
                </label>
                <label className={styles.segment}>
                  <input defaultChecked={sectional} disabled name="mock-settings-timer" type="radio" />
                  A timer per section
                </label>
              </div>
            </fieldset>
            <label className="field">
              <span className="field__label">Total duration (minutes)</span>
              <input className="input" defaultValue={value?.durationMinutes ?? 120} min={1} max={1440} name="durationMinutes" readOnly={sectional} required type="number" />
              {sectional ? <span className="field__hint">Change the duration in Section timing.</span> : null}
            </label>
          </>
        )}
      </section>
    </div>
  );
}
