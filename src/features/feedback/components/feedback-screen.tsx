import Image from "next/image";

import { Panel, ScrollPanel, SummaryCard } from "@/shared/ui";

import { statusLabels, type FeedbackMode, type FeedbackStatus } from "../feedback";
import type { Thought } from "../store";
import styles from "./feedback.module.css";
import { AnswerThoughtForm } from "./answer-thought-form";
import { ThoughtForm } from "./thought-form";

const dateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
const statusTag: Record<FeedbackStatus, string> = {
  discussing: "tag tag--gold",
  done: "tag tag--sage",
  new: "tag tag--ink",
  out_of_scope: "tag",
  planned: "tag tag--gold",
};

// One page, two links. The Client's link logs thoughts and shows every thought
// with its status and answer; the owner's link answers them.
export function FeedbackScreen({ code, mode, panel, thoughtId, thoughts }: {
  code: string;
  mode: FeedbackMode;
  panel?: string;
  thoughtId?: string;
  thoughts: Thought[];
}) {
  const selected = mode === "owner" && panel === "answer-thought"
    ? thoughts.find((thought) => String(thought.id) === thoughtId)
    : undefined;
  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <Image alt="Cospire" className={styles.logo} height={57} priority src="/cospire-wordmark.png" width={158} />
        <h1>{mode === "owner" ? "Feedback: all thoughts" : "Share a thought"}</h1>
        <p className="muted">
          {mode === "owner"
            ? "Answer each thought and set where it stands. The Client sees the status and your answer."
            : "Anything about the platform: a change, something new, something that is not working. One thought per entry."}
        </p>
      </header>

      <ScrollPanel label="Feedback entries">
        <div className={styles.entries}>
          {mode === "client" ? (
            <section className="panel">
              <ThoughtForm code={code} />
            </section>
          ) : null}
          {thoughts.length === 0 ? <p className="muted">Nothing has been logged yet.</p> : null}
          {thoughts.map((thought) => (
            <article className={`panel ${styles.thought}`} id={`thought-${thought.id}`} key={thought.id}>
              <div className="tag-row">
                {thought.urgent ? <span className="tag tag--rust">Urgent</span> : null}
                <span className={statusTag[thought.status]}>{statusLabels[thought.status]}</span>
              </div>
              <h2>{thought.title}</h2>
              <p className="muted">
                {thought.authorName ?? "No name given"} · {dateFormat.format(new Date(thought.createdAt))}
              </p>
              <p className={styles.text}>{thought.body}</p>
              {thought.screenshots.length ? (
                <div className={styles.shots}>
                  {thought.screenshots.map((url, index) => (
                    <a href={url} key={url} rel="noreferrer" target="_blank">
                      {/* A signed, short-lived URL: next/image cannot optimise it. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img alt={`Screenshot ${index + 1}`} loading="lazy" src={url} />
                    </a>
                  ))}
                </div>
              ) : null}
              {mode === "owner" ? (
                <SummaryCard
                  edit={{
                    extra: { thought: thought.id },
                    label: "Edit answer",
                    panel: "answer-thought",
                    panelTitle: "Answer feedback",
                  }}
                  headingLevel={3}
                  lines={[thought.reply ? <span className={styles.text}>{thought.reply}</span> : "No answer yet"]}
                  title="Answer"
                />
              ) : thought.reply ? (
                <div className={styles.reply}>
                  <span className="field__label">Answer{thought.repliedAt ? ` · ${dateFormat.format(new Date(thought.repliedAt))}` : ""}</span>
                  <p className={styles.text}>{thought.reply}</p>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      </ScrollPanel>
      {selected ? (
        <Panel current={panel} drop={["thought"]} name="answer-thought" title="Answer feedback">
          <AnswerThoughtForm
            code={code}
            key={selected.id}
            thought={selected}
          />
        </Panel>
      ) : null}
    </main>
  );
}
