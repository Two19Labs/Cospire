"use client";

import { sectionName as displayName } from "@/features/test-engine/paper";

import { paperSections, type PaperData, type PaperSettings } from "../paper-import";
import styles from "./mock-settings.module.css";

// The mock a paper becomes (D9, row 5): "The mock" and "Timing" as two cards
// side by side, rare options under More settings, and minutes only when the
// timer is per section, with a live total instead of a "must add up" sentence.

const types: Array<[string, string]> = [["mcq", "Single-correct MCQ"], ["mcq_multi", "Multiple-correct MCQ"], ["numerical", "Numerical"]];

const whole = (value: string) => (/^\d{1,4}$/.test(value.trim()) ? Number(value) : NaN);

function minutesOf(data: PaperData, name: string): string {
  const sections = paperSections(data.items);
  return data.settings.sectionMinutes[name] ?? String(sections.find((section) => section.name === name)?.minutes ?? "");
}

export function settingsReady(data: PaperData): boolean {
  const { settings } = data;
  const duration = whole(settings.durationMinutes);
  const attempts = whole(settings.maxAttempts);
  if (!settings.title.trim() || !(duration >= 1 && duration <= 1440) || !(attempts >= 1 && attempts <= 100)) return false;
  if (!/^\d+(\.\d{1,2})?$/.test(settings.negativeMarking.trim()) || Number(settings.negativeMarking) > 100) return false;
  if (!settings.sectional) return true;
  const minutes = paperSections(data.items).map((section) => whole(minutesOf(data, section.name)));
  return minutes.every((value) => value >= 1) && minutes.reduce((sum, value) => sum + value, 0) === duration;
}

export function PaperMockSettings({ data, onChange, topicTest = false }: { data: PaperData; onChange: (data: PaperData) => void; topicTest?: boolean }) {
  const { settings } = data;
  const sections = paperSections(data.items);
  const change = (patch: Partial<PaperSettings>) => onChange({ ...data, settings: { ...settings, ...patch } });
  const total = sections.reduce((sum, section) => sum + (whole(minutesOf(data, section.name)) || 0), 0);
  const duration = whole(settings.durationMinutes);

  if (topicTest) {
    return (
      <div className={styles.grid}>
        <section className={styles.card}>
          <h4 className={styles.cardTitle}>The topic test</h4>
          <label className="field">
            <span className="field__label">Title</span>
            <input className="input" maxLength={160} onChange={(event) => change({ title: event.target.value })} required value={settings.title} />
          </label>
          <p className={styles.hint}>
            Published and added to the module by the button below. One section, no timer shown, not proctored, and
            students can retake it. Results and solutions show straight after they submit.
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className={styles.grid}>
      <section className={styles.card}>
        <h4 className={styles.cardTitle}>The mock</h4>
        <label className="field">
          <span className="field__label">Title</span>
          <input className="input" maxLength={160} onChange={(event) => change({ title: event.target.value })} required value={settings.title} />
        </label>
        <div className={styles.two}>
          <label className="field">
            <span className="field__label">Attempts allowed</span>
            <input className="input" max={100} min={1} onChange={(event) => change({ maxAttempts: event.target.value })} required type="number" value={settings.maxAttempts} />
          </label>
          <label className="field">
            <span className="field__label">Penalty per wrong answer</span>
            <input className="input" max={100} min={0} onChange={(event) => change({ negativeMarking: event.target.value })} required step="0.01" type="number" value={settings.negativeMarking} />
          </label>
        </div>
        <details className={styles.more}>
          <summary>More settings</summary>
          <div className={styles.moreBody}>
            <fieldset className={styles.fieldset}>
              <legend className="field__label">Penalty applies to</legend>
              <div className={styles.checks}>
                {types.map(([type, label]) => (
                  <label className="mock-toggle" key={type}>
                    <input
                      checked={settings.negativeTypes.includes(type)}
                      onChange={(event) => change({ negativeTypes: event.target.checked ? [...settings.negativeTypes, type] : settings.negativeTypes.filter((entry) => entry !== type) })}
                      type="checkbox"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className={styles.checks}>
              <label className="mock-toggle">
                <input checked={settings.proctoring} onChange={(event) => change({ proctoring: event.target.checked })} type="checkbox" />
                Proctoring on
              </label>
              <label className="mock-toggle">
                <input checked={settings.allowMobile} onChange={(event) => change({ allowMobile: event.target.checked })} type="checkbox" />
                Allow phones
              </label>
              <span className="field__hint">Phone attempts are always unproctored.</span>
            </div>
            <label className="field">
              <span className="field__label">Instructions</span>
              <textarea className="input input--area" maxLength={20000} onChange={(event) => change({ instructions: event.target.value })} rows={3} value={settings.instructions} />
            </label>
          </div>
        </details>
      </section>

      <section className={styles.card}>
        <h4 className={styles.cardTitle}>Timing</h4>
        <fieldset className={styles.timerChoice}>
          <legend className="field__label">Timer</legend>
          <div className={styles.segmented}>
            <label className={styles.segment}>
              <input checked={!settings.sectional} name="paper-timer" onChange={() => change({ sectional: false })} type="radio" />
              One overall timer
            </label>
            <label className={styles.segment}>
              <input checked={settings.sectional} name="paper-timer" onChange={() => change({ sectional: true })} type="radio" />
              A timer per section
            </label>
          </div>
        </fieldset>
        <label className="field">
          <span className="field__label">Total duration (minutes)</span>
          <input className="input" max={1440} min={1} onChange={(event) => change({ durationMinutes: event.target.value })} required type="number" value={settings.durationMinutes} />
        </label>
        {settings.sectional ? (
          <>
            <div className={styles.minutes}>
              {sections.map((section) => (
                <label className={styles.minuteRow} key={section.name}>
                  <span>
                    <strong>{displayName(section.name) || "Section"}</strong>{" "}
                    <span className="muted">
                      · {section.questions} {section.questions === 1 ? "question" : "questions"}
                    </span>
                  </span>
                  <input
                    aria-label={`Minutes for ${section.name || "the section"}`}
                    className="input"
                    max={1440}
                    min={1}
                    onChange={(event) => change({ sectionMinutes: { ...settings.sectionMinutes, [section.name]: event.target.value } })}
                    type="number"
                    value={minutesOf(data, section.name)}
                  />
                </label>
              ))}
            </div>
            <p aria-live="polite" className={`${styles.total} ${total === duration ? styles.totalOk : styles.totalWarn}`}>
              <strong>
                {total} of {Number.isFinite(duration) ? duration : 0} min
              </strong>
            </p>
          </>
        ) : (
          <p className={styles.hint}>
            {sections.length} {sections.length === 1 ? "section" : "sections"}, in the paper&apos;s order. Students move freely between them.
          </p>
        )}
      </section>
    </div>
  );
}
