"use client";

import Link from "next/link";
import { useState } from "react";

import { sectionName as displayName } from "@/features/test-engine/paper";
import { Button, Dialog, SubmitButton } from "@/shared/ui";

import { mergeSectionsAction, mergeTopicsAction } from "../actions/section-actions";
import { buildQuestionsHref } from "../list-params";
import { topicMaxLength } from "../question-input";
import { mergeSentence } from "../topic-names";
import styles from "./sections-screen.module.css";

interface Section {
  id: number;
  name: string;
  questionCount: number;
}

type Ask = { from: string[]; into: string } | { section: Section } | null;

const count = (questions: number) => `${questions} ${questions === 1 ? "question" : "questions"}`;

// One section's topics: rename in place, tick two or more to merge them, or
// move the whole section into another. Every merge is confirmed with numbers.
export function SectionTopics({ others, section, topics }: {
  others: Section[];
  section: Section;
  topics: Array<{ listed: number; questions: number; topic: string }>;
}) {
  const [ticked, setTicked] = useState<string[]>([]);
  const [target, setTarget] = useState("");
  const [ask, setAsk] = useState<Ask>(null);
  const merging = ask && "from" in ask ? ask : null;
  const moving = ask && "section" in ask ? ask.section : null;
  const listId = `topic-names-${section.id}`;

  function merge() {
    const most = topics.filter((entry) => ticked.includes(entry.topic)).sort((a, b) => b.questions - a.questions)[0];
    if (most) setAsk({ from: ticked, into: most.topic });
  }

  return (
    <>
      {topics.length === 0 ? (
        <p className="muted">No topics yet.</p>
      ) : (
        <ul aria-label={`Topics in ${displayName(section.name)}`} className={styles.topics}>
          {topics.map(({ listed, questions, topic }) => (
            <li key={topic}>
              <label className={styles.tick}>
                <input
                  checked={ticked.includes(topic)}
                  onChange={(event) => setTicked(event.target.checked ? [...ticked, topic] : ticked.filter((name) => name !== topic))}
                  type="checkbox"
                />
                <span className="visually-hidden">Tick {displayName(topic)} to merge</span>
              </label>
              <span className={styles.name}>
                {listed > 0 ? (
                  <Link href={buildQuestionsHref("/admin/questions", { sectionId: section.id, topic })}>{displayName(topic)}</Link>
                ) : (
                  displayName(topic)
                )}{" "}
                <span className="muted">
                  ({count(questions)}{listed < questions ? `, ${questions - listed} of them archived or inside sets` : ""})
                </span>
              </span>
              <details className={styles.renaming}>
                <summary>
                  Rename<span className="visually-hidden"> {displayName(topic)}</span>
                </summary>
                <form
                  action={mergeTopicsAction}
                  className={styles.rename}
                  onSubmit={(event) => {
                    // A name another topic already has is a merge: ask first.
                    const into = String(new FormData(event.currentTarget).get("into")).trim().replace(/\s+/g, " ");
                    if (into === topic) event.preventDefault();
                    else if (topics.some((entry) => entry.topic === into)) {
                      event.preventDefault();
                      setAsk({ from: [topic], into });
                    }
                  }}
                >
                  <input name="sectionId" type="hidden" value={section.id} />
                  <input name="from" type="hidden" value={topic} />
                  <input aria-label={`New name for ${displayName(topic)}`} className="input input--compact" defaultValue={topic} maxLength={topicMaxLength} name="into" required />
                  <SubmitButton compact pendingLabel="Renaming…" variant="secondary">
                    Rename
                  </SubmitButton>
                </form>
              </details>
            </li>
          ))}
        </ul>
      )}

      <div className={styles.actions}>
        {topics.length > 1 ? (
          <Button disabled={ticked.length < 2} onClick={merge} variant="secondary">
            Merge ticked topics
          </Button>
        ) : null}
        {others.length > 0 ? (
          <>
            <label>
              Merge into...{" "}
              <select className="input input--compact" onChange={(event) => setTarget(event.target.value)} value={target}>
                <option value="">Another section</option>
                {others.map((other) => <option key={other.id} value={other.id}>{displayName(other.name)}</option>)}
              </select>
            </label>
            <Button
              disabled={!target}
              onClick={() => {
                const into = others.find((other) => String(other.id) === target);
                if (into) setAsk({ section: into });
              }}
              variant="secondary"
            >
              Merge section
            </Button>
          </>
        ) : null}
      </div>

      <Dialog onOpenChange={(open) => (open ? undefined : setAsk(null))} open={ask !== null} title={moving ? "Merge sections" : "Merge topics"}>
        {merging ? (
          <form action={mergeTopicsAction} className="stack-form">
            <input name="sectionId" type="hidden" value={section.id} />
            <input name="confirmed" type="hidden" value="yes" />
            {merging.from.map((name) => <input key={name} name="from" type="hidden" value={name} />)}
            <label className="field">
              <span className="field__label">Name to keep</span>
              <input
                className="input"
                list={listId}
                maxLength={topicMaxLength}
                name="into"
                onChange={(event) => setAsk({ from: merging.from, into: event.target.value })}
                required
                value={merging.into}
              />
              <datalist id={listId}>
                {topics.map((entry) => <option key={entry.topic} value={entry.topic} />)}
              </datalist>
            </label>
            <p aria-live="polite">{mergeSentence(topics, merging.from, merging.into, displayName)}</p>
            <SubmitButton pendingLabel="Merging…">Merge</SubmitButton>
          </form>
        ) : null}
        {moving ? (
          <form action={mergeSectionsAction} className="stack-form">
            <input name="from" type="hidden" value={section.id} />
            <input name="into" type="hidden" value={moving.id} />
            <p>
              {displayName(section.name)} ({section.questionCount}) and {displayName(moving.name)} ({moving.questionCount}) become{" "}
              {displayName(moving.name)} ({section.questionCount + moving.questionCount}). {displayName(section.name)} is then removed.
            </p>
            <p className="muted">Papers already built keep the section name they were built with.</p>
            <SubmitButton pendingLabel="Merging…">Merge</SubmitButton>
          </form>
        ) : null}
      </Dialog>
    </>
  );
}
