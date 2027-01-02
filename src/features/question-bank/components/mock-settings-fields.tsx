"use client";

import { useState, type FormEvent, type ReactNode } from "react";

import { Icon, type IconName } from "@/features/auth/components/icon";
import { openingInput } from "@/features/test-engine/opening";

import { maxEditableMockSections, maxMockMessage, mockSettingsFormId } from "../mock-form";
import type { MockEditorValue } from "../queries/mock-builder";
import styles from "./mock-settings.module.css";
import { SectionSlots } from "./section-slots";

// Every setting of a mock, under short headings: the whole of New mock's form
// and of the mock page's. Field names are the server action's. Once students
// have sat the mock the database keeps its settings, so they are greyed out with
// a lock, and the notice at the top of the page says why; the opening date and
// the message are not among them.
const satReason = "Fixed: students have already sat this mock.";

function Group({ children, full = false, icon, locked, title }: { children: ReactNode; full?: boolean; icon: IconName; locked: boolean; title: string }) {
  return (
    <fieldset className={full ? `${styles.card} ${styles.full}` : styles.card} disabled={locked}>
      <h4 className={`titled ${styles.cardTitle}`}>
        <Icon name={icon} />
        {title}
        {locked ? (
          <span className={styles.lock} title={satReason}>
            <Icon name="lock" />
            <span className="visually-hidden">{satReason}</span>
          </span>
        ) : null}
      </h4>
      {children}
    </fieldset>
  );
}

function positive(value: FormDataEntryValue | null): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

// `message` is given on the mock page only, and the opening date goes with it.
export function MockSettingsFields({ locked = false, message, value }: { locked?: boolean; message?: string; value?: MockEditorValue }) {
  const topicTest = value?.isTopicTest === true;
  const sections = value?.sections ?? [];
  const sectional = sections.some((section) => section.durationMinutes !== null);
  // One mark across the mock is the mock's; only differing ones show per section.
  const common = sections.every((section) => section.marks === sections[0]?.marks);
  const [total, setTotal] = useState(sections.reduce((sum, section) => sum + (section.durationMinutes ?? 0), 0));
  const [duration, setDuration] = useState(value?.durationMinutes ?? 120);

  const slots = Array.from({ length: maxEditableMockSections }, (_, index) => ({
    title: sections[index]?.title ?? "",
    minutes: sections[index]?.durationMinutes ?? null,
    marks: common ? null : sections[index]?.marks ?? null,
    questions: sections[index]?.answerableCount ?? null,
    setCount: sections[index]?.setCount ?? 0,
  }));

  function updateTotal(event: FormEvent<HTMLElement>) {
    const owner = (event.target as HTMLInputElement).form;
    if (!owner) return;
    const form = new FormData(owner);
    setDuration(positive(form.get("durationMinutes")));
    setTotal(slots.reduce((sum, _, index) => (
      String(form.get(`sectionTitle_${index}`) ?? "").trim() ? sum + positive(form.get(`sectionDuration_${index}`)) : sum
    ), 0));
  }

  return (
    <div className={styles.holder}>
    <div className={styles.wide}>
      <Group icon="test" locked={locked} title={topicTest ? "The topic test" : "The mock"}>
        <label className="field">
          <span className="field__label">Name</span>
          <input className="input" defaultValue={value?.title} maxLength={160} name="title" required />
        </label>
        <label className="field">
          <span className="field__label">Instructions</span>
          <textarea className="input input--area" defaultValue={value?.instructions} maxLength={20000} name="instructions" rows={3} />
        </label>
      </Group>

      <Group icon="check" locked={locked} title="Marking">
        <label className="field">
          <span className="field__label">Marks per correct answer</span>
          <input className="input" defaultValue={value ? (common ? sections[0]?.marks ?? "" : "") : 1} max={100} min={0.01} name="marks" placeholder="Each question's own" step="0.01" type="number" />
          {topicTest ? null : <span className="field__hint">Marks typed against a section take precedence.</span>}
        </label>
        <label className="field">
          <span className="field__label">Penalty per wrong answer (0 for none)</span>
          <input className="input" defaultValue={value?.negativeMarking ?? "0.33"} max={100} min={0} name="negativeMarking" required step="0.01" type="number" />
        </label>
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
      </Group>

      <div className={styles.stacked}>
      <Group icon="users" locked={locked} title="Attempts and devices">
        <label className="field">
          <span className="field__label">Attempts allowed</span>
          <input className="input" defaultValue={value?.maxAttempts ?? 2} max={100} min={1} name="maxAttempts" required type="number" />
        </label>
        <div className={styles.checks}>
          <label className="mock-toggle">
            <input defaultChecked={value?.allowMobile ?? true} name="allowMobile" type="checkbox" />
            Allow phones
          </label>
          <span className="field__hint">Phone attempts are always unproctored.</span>
        </div>
      </Group>

      <Group icon="eye" locked={locked} title="Proctoring">
        <label className="mock-toggle">
          <input defaultChecked={!topicTest && (value?.proctoringEnabled ?? true)} disabled={topicTest} name="proctoringEnabled" type="checkbox" />
          Proctored: records leaving full screen and switching tabs
        </label>
        {topicTest ? <p className={styles.reason}>Topic tests are never proctored.</p> : null}
      </Group>
      </div>

      <Group full icon="clock" locked={locked} title="Timer and sections">
        {topicTest ? (
          <p className={styles.hint}>A topic test has no timer: it is one section and students move freely between questions.</p>
        ) : (
          <div className={`mock-timing ${styles.timing}`} onInput={updateTotal}>
            <fieldset className={styles.timerChoice}>
              <legend className="field__label">Timer for</legend>
              <div className={styles.segmented}>
                <label className={styles.segment}>
                  <input defaultChecked={!sectional} name="timingMode" type="radio" value="overall" />
                  The whole paper
                </label>
                <label className={styles.segment}>
                  <input defaultChecked={sectional} name="timingMode" type="radio" value="sectional" />
                  Each section
                </label>
              </div>
            </fieldset>
            <label className="field">
              <span className="field__label">Total time (minutes)</span>
              <input className="input" defaultValue={value?.durationMinutes ?? 120} max={1440} min={1} name="durationMinutes" required type="number" />
            </label>
            <SectionSlots formId={mockSettingsFormId} initial={sections.length} slots={slots} />
            <p aria-live="polite" className={`${styles.total} ${total === duration ? styles.totalOk : styles.totalWarn}`}>
              <strong>Sections add up to {total} of {duration} min</strong>
            </p>
          </div>
        )}
      </Group>

      {message === undefined ? null : (
        <section className={styles.card}>
          <h4 className={`titled ${styles.cardTitle}`}><Icon name="cal" />Opening date</h4>
          <label className="field">
            <span className="field__label">Students can start from (India time)</span>
            <input className="input" defaultValue={openingInput(value?.opensAt ?? null)} name="opensAt" type="datetime-local" />
            <span className="field__hint">Until then they see the date it opens. Leave empty to open it now.</span>
          </label>
        </section>
      )}

      {message === undefined ? null : (
        <section className={`${styles.card} ${styles.message}`}>
          <h4 className={`titled ${styles.cardTitle}`}><Icon name="inbox" />Message</h4>
          <label className="field">
            <span className="field__label">Shown under the score after a student&apos;s first attempt</span>
            <textarea className="input input--area" defaultValue={message} maxLength={maxMockMessage} name="message" rows={4} />
            <span className="field__hint">Plain text. Leave empty for no message.</span>
          </label>
        </section>
      )}
    </div>
    </div>
  );
}
