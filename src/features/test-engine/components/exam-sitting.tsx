"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import type { QuestionType } from "@/features/question-bank/question-input";
import { nextSectionAction, saveAnswerAction, saveResponseAction, submitAttemptAction } from "../actions/attempt-actions";
import { essayAnswerMaxLength } from "../answer";
import { wordCount } from "../essay-choice";
import { formatMarks } from "../marks";
import { Countdown } from "./countdown";
import { ExamFrame } from "./exam-frame";
import { FullscreenButton } from "./fullscreen";
import { ProctorWatch } from "./proctor-watch";
import { QuestionDisplay } from "./question-display";
import { RichText } from "./rich-text";
import styles from "./exam.module.css";

export interface SittingQuestion {
  body: string;
  id: number;
  imageUrls: string[];
  marks: number;
  // 1-based across the whole paper, as a student counts.
  number: number;
  options: { id: string; text: string }[];
  passageId: number | null;
  sectionId: number;
  type: QuestionType;
  wordLimit: number | null;
}

export interface Draft {
  review: boolean;
  values: string[];
}

export interface SittingProps {
  attemptId: number;
  deadline: string;
  error: string | null;
  // The next section's title, when this one can be left for it.
  following: string | null;
  // A topic test hides the countdown; the server-side timer is unchanged.
  hideTimer?: boolean;
  name: string;
  negative: { marks: number; types: string[] };
  passages: Record<number, { body: string; imageUrls: string[] }>;
  // A phone attempt: unproctored for good (operating manual §1.5), and said so.
  phone: boolean;
  // An admin looking at a mock: no attempt exists, so nothing is saved or
  // submitted and no clock runs. Absent for every real sitting.
  preview?: { backHref: string; minutes: number };
  // Warn-and-log proctoring is on for this attempt.
  proctored: boolean;
  questions: SittingQuestion[];
  // Validated subject-study return path for an inline topic test; null otherwise.
  returnTo?: string | null;
  saved: Record<number, Draft>;
  sectionTitle: string | null;
  // `sub` is the section's own time limit ("40 min"), empty when it has none.
  sections: { id: number; state: "current" | "done" | "open" | "upcoming"; sub: string; title: string }[];
  serverNow: string;
  startNumber: number;
  title: string;
}

const errors: Record<string, string> = {
  closed: "That answer was not saved: the time for this section or paper has run out.",
  invalid: "That answer could not be read. Choose again.",
  submit: "The test could not be submitted. Try again.",
};

const typeLabels: Record<string, string> = {
  essay: "Essay",
  mcq: "Single correct",
  mcq_multi: "Multiple correct",
  numerical: "Typed answer",
};

type Status = "answered" | "both" | "notAnswered" | "review" | "unseen";

const answered = (draft: Draft | undefined) => Boolean(draft && draft.values.some((value) => value.trim() !== ""));

function statusOf(draft: Draft | undefined, visited: boolean): Status {
  const isAnswered = answered(draft);
  if (isAnswered && draft?.review) return "both";
  if (isAnswered) return "answered";
  if (draft?.review) return "review";
  return visited ? "notAnswered" : "unseen";
}

// Spoken by a screen reader on each palette cell. v9 draws "not answered" and
// "not visited" alike, so the words are where the difference survives.
const statusLabel: Record<Status, string> = {
  answered: "Answered",
  both: "Answered and marked (will be evaluated)",
  notAnswered: "Not answered",
  review: "Marked for review",
  unseen: "Not visited",
};

// v9's cells: answered is filled, marked carries a dot, answered and marked is
// both, and everything else (not answered, not visited) is the plain cell.
const cellClass: Record<Status, string> = {
  answered: styles.answered,
  both: `${styles.answered} ${styles.both}`,
  notAnswered: "",
  review: styles.review,
  unseen: "",
};

// "Priya Sharma" -> "PS", as v9's avatar has it.
const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase() || "?";

const same = (a: Draft | undefined, b: Draft | undefined) =>
  (a?.review ?? false) === (b?.review ?? false) && JSON.stringify(a?.values ?? []) === JSON.stringify(b?.values ?? []);

// One section of a paper, sat in the browser. The whole section arrives in one
// request, so moving between its questions is a change of state here -- no
// navigation, no skeleton -- and each answer is saved in the background as it
// changes, through `saveResponseAction`, where the database decides whether
// the clock still allows it.
//
// **It is still one form posting to `saveAnswerAction`.** Without JavaScript
// every button is a plain submit, exactly as before: save, then move. With it,
// `onSubmit` takes over the moves and leaves only the countdown's time-up post
// to go through as a form, so the answer on screen is saved inside the grace.
export function ExamSitting(props: SittingProps) {
  const { attemptId, questions } = props;
  const previewing = props.preview !== undefined;
  const router = useRouter();
  const startIndex = Math.max(0, questions.findIndex((question) => question.number === props.startNumber));
  const [index, setIndex] = useState(startIndex);
  const [drafts, setDrafts] = useState<Record<number, Draft>>(props.saved);
  const [visited, setVisited] = useState<Set<number>>(
    () => new Set([...Object.keys(props.saved).map(Number), questions[startIndex]?.id].filter((id): id is number => id !== undefined)),
  );
  const [inFlight, setInFlight] = useState(0);
  const [failed, setFailed] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(props.error && errors[props.error] ? errors[props.error] : null);
  const [confirm, setConfirm] = useState<"leave" | "submit" | null>(null);
  // The dialog's button was pressed: from then until the next screen it stays
  // disabled, unless the last answer could not be sent.
  const [sending, setSending] = useState(false);
  const [slow, setSlow] = useState(false);
  const [unsent, setUnsent] = useState(false);
  const sendingRef = useRef(false);
  const readyRef = useRef(false);
  // Questions whose latest save never reached the server.
  const offlineRef = useRef(new Set<number>());

  // What the server is known to hold, what is waiting to go, and one queue so
  // two saves of one answer can never land out of order.
  const draftsRef = useRef(drafts);
  const serverRef = useRef<Record<number, Draft>>(props.saved);
  const timers = useRef(new Map<number, number>());
  const queue = useRef<Promise<void>>(Promise.resolve());
  const questionPane = useRef<HTMLDivElement>(null);

  const flush = useCallback(
    (questionId: number) => {
      if (previewing) return queue.current;
      const timer = timers.current.get(questionId);
      if (timer !== undefined) window.clearTimeout(timer);
      timers.current.delete(questionId);
      queue.current = queue.current.then(async () => {
        const draft = draftsRef.current[questionId];
        // After a save that got no reply, what the server holds is unknown, so
        // the answer goes again even if it is back to the last one confirmed.
        if (!draft || (same(draft, serverRef.current[questionId]) && !offlineRef.current.has(questionId))) return;
        setInFlight((count) => count + 1);
        try {
          const result = await saveResponseAction(attemptId, questionId, draft.values, draft.review);
          // Any reply, a refusal included, means it was sent.
          offlineRef.current.delete(questionId);
          if (result.ok) {
            serverRef.current = { ...serverRef.current, [questionId]: draft };
            setFailed(null);
          } else if (result.reason === "invalid") {
            setFailed(errors.invalid);
          } else {
            // The clock or the section ran out: show what the server has.
            setFailed(errors.closed);
            router.refresh();
          }
        } catch {
          // Offline, or the server did not answer. Kept, and tried again.
          offlineRef.current.add(questionId);
          setFailed("Not saved yet -- check your connection. Trying again…");
          timers.current.set(questionId, window.setTimeout(() => flush(questionId), 3000));
        } finally {
          setInFlight((count) => count - 1);
        }
      });
      return queue.current;
    },
    [attemptId, previewing, router],
  );

  const flushAll = useCallback(() => {
    for (const id of Object.keys(draftsRef.current).map(Number)) void flush(id);
    return queue.current;
  }, [flush]);

  const update = (questionId: number, draft: Draft, delay: number) => {
    const next = { ...draftsRef.current, [questionId]: draft };
    draftsRef.current = next;
    setDrafts(next);
    const timer = timers.current.get(questionId);
    if (timer !== undefined) window.clearTimeout(timer);
    timers.current.set(questionId, window.setTimeout(() => void flush(questionId), delay));
  };

  // Leaving the page -- a reload, a closed tab -- sends what is waiting.
  useEffect(() => {
    const onHide = () => void flushAll();
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [flushAll]);

  // The confirm dialog closes on Escape, as every v9 dialog does.
  useEffect(() => {
    if (!confirm) return;
    setUnsent(false);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !sendingRef.current) setConfirm(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [confirm]);

  // A way out if the next screen never arrives, as `SubmitButton` offers.
  useEffect(() => {
    if (!sending) return;
    const timer = window.setTimeout(() => setSlow(true), 8000);
    return () => {
      window.clearTimeout(timer);
      setSlow(false);
    };
  }, [sending]);

  // "Submit" and "Leave section". The click is taken at once; the waiting saves
  // go first, then the form is posted again and this time let through to its
  // action. A save the server refused (time up, a bad answer) does not stop it,
  // one that never arrived does.
  const send = (event: FormEvent<HTMLFormElement>) => {
    if (readyRef.current) {
      readyRef.current = false;
      return;
    }
    event.preventDefault();
    if (sendingRef.current) return;
    const form = event.currentTarget;
    sendingRef.current = true;
    setSending(true);
    setUnsent(false);
    void flushAll().then(() => {
      if (offlineRef.current.size > 0 || !navigator.onLine) {
        sendingRef.current = false;
        setSending(false);
        setUnsent(true);
        return;
      }
      // In a new task, never straight from this promise. With nothing waiting to
      // be saved the promise settles while the browser is still dispatching the
      // click's own submit event, and a form ignores `requestSubmit()` until that
      // is over: the button then said "Submitting…" for ever and sent nothing.
      window.setTimeout(() => {
        readyRef.current = true;
        form.requestSubmit();
      }, 0);
    });
  };

  // The server sent the student back with an error (`?error=submit`): this
  // sitting is the same one, so say why and give the button back. `serverNow`
  // is new on every answer, so a second failure is noticed too.
  useEffect(() => {
    if (!props.error || !errors[props.error]) return;
    setNotice(errors[props.error]);
    setConfirm(null);
    setSending(false);
    sendingRef.current = false;
    readyRef.current = false;
  }, [props.error, props.serverNow]);

  const question = questions[index];
  const go = (target: number) => {
    if (!question || target < 0 || target >= questions.length) return;
    void flush(question.id);
    const to = questions[target];
    setIndex(target);
    setVisited((seen) => new Set(seen).add(to.id));
    setNotice(null);
    // The address follows, so a reload opens on the same question and keeps
    // the inline topic test's return path.
    window.history.replaceState(
      null,
      "",
      `?q=${to.number}${props.returnTo ? `&returnTo=${encodeURIComponent(props.returnTo)}` : ""}`,
    );
    questionPane.current?.scrollTo({ top: 0 });
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const name = submitter?.name ?? "goto";
    const value = submitter?.value ?? "";
    event.preventDefault();
    if (!question) return;
    const current = draftsRef.current[question.id] ?? { review: false, values: [] };

    // Time is up. This used to let the form post natively, which is a real
    // browser navigation to a new document, and a new document always exits
    // full screen -- measured, with the full screen gone and the exam carrying
    // on without it (`scripts/verify/exam-fullscreen.mjs`). Every other move
    // in a sitting stays inside this document, so this was the one that cost a
    // proctored student their full screen and could have written a
    // `fullscreen_exit` nobody caused.
    //
    // So the answers waiting go first, inside the server's grace the database
    // allows, and only then does the paper move on, as a client navigation
    // carrying `auto=1`. Without JavaScript the button still posts the form
    // and the server still redirects, exactly as before.
    if (name === "intent" && value === "timeup") {
      void flushAll().then(() => {
        // Already there, because the countdown ran out without the student
        // moving a question since the last one did.
        if (window.location.search.includes("auto=1")) router.refresh();
        else
          router.replace(
            `/student/attempts/${attemptId}?auto=1${props.returnTo ? `&returnTo=${encodeURIComponent(props.returnTo)}` : ""}`,
          );
      });
      return;
    }

    if (name === "goto") {
      const target = questions.findIndex((entry) => entry.number === Number(value));
      go(target >= 0 ? target : Math.min(index + 1, questions.length - 1));
    } else if (value === "clear") {
      update(question.id, { ...current, values: [] }, 0);
    } else if (value === "review-next") {
      update(question.id, { ...current, review: true }, 0);
      go(Math.min(index + 1, questions.length - 1));
    } else if (value === "submit" || value === "leave") {
      void flush(question.id);
      void flushAll();
      setConfirm(value);
    }
  };

  if (!question) return null;
  const draft = drafts[question.id] ?? { review: false, values: [] };
  const passage = question.passageId === null ? null : props.passages[question.passageId];
  const previous = questions[index - 1];
  const next = questions[index + 1];
  const statuses = questions.map((entry) => statusOf(drafts[entry.id], visited.has(entry.id)));
  const count = (wanted: Status[]) => statuses.filter((status) => wanted.includes(status)).length;
  const penalised = props.negative.marks > 0 && props.negative.types.includes(question.type);
  // A paper with several untimed sections (2026-10-19): every section is open,
  // the tabs move between them, and the palette shows the current one's.
  const freeSections = props.sections.length > 1 && props.sections.every((section) => section.state === "open");
  const shownSection = freeSections ? props.sections.find((section) => section.id === question.sectionId) ?? null : null;
  const palette = questions.flatMap((entry, position) => (shownSection && entry.sectionId !== shownSection.id ? [] : [{ entry, position }]));
  const paletteTitle = props.sectionTitle ?? shownSection?.title ?? null;

  // "Choose 1 of 2": the essays of one section are topics to choose from.
  const topics = question.type === "essay" ? questions.filter((entry) => entry.type === "essay" && entry.sectionId === question.sectionId) : [];
  const bothWritten = topics.filter((entry) => answered(drafts[entry.id])).length > 1;
  const words = question.type === "essay" ? wordCount(draft.values[0] ?? "") : 0;
  const over = question.wordLimit === null ? 0 : words - question.wordLimit;

  // The interactive answer control, handed to QuestionDisplay in place of its
  // static student view. It carries the answer state, so it stays here.
  const answerControl =
    question.type === "essay" ? (
      <>
      {topics.length > 1 ? (
        <div className={styles.topics}>
          <p>
            <strong>Choose one topic.</strong> Only one essay counts{bothWritten ? ": you have written both, so the higher marked one" : ""}.
          </p>
          <div className={styles.topicButtons}>
            {topics.map((entry, position) => (
              <button aria-pressed={entry.id === question.id} className={styles.topic} key={entry.id} name="goto" type="submit" value={entry.number}>
                Topic {position + 1}
                {answered(drafts[entry.id]) ? " · started" : ""}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <label className={styles.typed}>
        <span className={styles.eyebrow}>Write your essay</span>
        <textarea
          className={styles.essay}
          maxLength={essayAnswerMaxLength}
          name="answer"
          // The same background save every other answer uses, on the
          // same delay as the typed answer box: a keystroke does not
          // post, a pause does.
          onChange={(event) => update(question.id, { ...draft, values: [event.target.value] }, 800)}
          placeholder="Your answer"
          rows={14}
          value={draft.values[0] ?? ""}
        />
        <span className={over > 0 ? `${styles.hint} ${styles.over}` : styles.hint}>
          {question.wordLimit === null ? `${words} words.` : `${words} of ${question.wordLimit} words.`}
          {over > 0 ? ` ${over} over the limit.` : ""} Marked by your mentor after you submit, not by the computer.
        </span>
      </label>
      </>
    ) : question.type === "numerical" ? (
      <label className={styles.typed}>
        <span className={styles.eyebrow}>Type your answer</span>
        <input
          autoComplete="off"
          inputMode="decimal"
          maxLength={50}
          name="answer"
          onChange={(event) => update(question.id, { ...draft, values: [event.target.value] }, 800)}
          placeholder="Your answer"
          value={draft.values[0] ?? ""}
        />
      </label>
    ) : (
      <div className={styles.options}>
        {question.options.map((option, position) => (
          <label className={`${styles.option} ${question.type === "mcq_multi" ? styles.optionMulti : ""}`} key={option.id}>
            <input
              checked={draft.values.includes(option.id)}
              name="answer"
              onChange={(event) => {
                const values =
                  question.type === "mcq_multi"
                    ? event.target.checked
                      ? [...draft.values, option.id]
                      : draft.values.filter((id) => id !== option.id)
                    : [option.id];
                update(question.id, { ...draft, values }, 0);
              }}
              type={question.type === "mcq_multi" ? "checkbox" : "radio"}
              value={option.id}
            />
            <span aria-hidden="true" className={styles.letter}>
              {String.fromCharCode(65 + position)}
            </span>
            <RichText className={styles.body} text={option.text} />
          </label>
        ))}
      </div>
    );

  const saveState = failed ? (
    <span className={`${styles.saveState} ${styles.saveError}`} role="status">
      {failed}
    </span>
  ) : (
    <span className={styles.saveState} role="status">
      {previewing ? "Nothing is saved" : inFlight > 0 ? "Saving…" : "All answers saved"}
    </span>
  );

  return (
    <ExamFrame
      right={
        <>
          {props.preview ? <Link className={styles.topBack} href={props.preview.backHref}>← Back to mock</Link> : null}
          {props.proctored ? <span className={styles.chip}>Proctored</span> : null}
          {props.phone ? <span className={`${styles.chip} ${styles.chipWarn}`}>Unproctored (phone)</span> : null}
          {props.proctored ? null : <FullscreenButton />}
          {/* Decoration: the server holds the clock and refuses a late answer.
              A topic test hides the countdown; the timer still runs server-side. */}
          {props.hideTimer ? null : (
            <div className={styles.timer}>
              <span className={styles.timerLabel}>Time left</span>
              {props.preview ? (
                <span className={styles.clock}>{props.preview.minutes}:00</span>
              ) : (
                <Countdown deadline={props.deadline} formId="question-form" serverNow={props.serverNow} submitterId="timeup-button" />
              )}
            </div>
          )}
        </>
      }
      sub={
        <>
          {props.name} · {saveState}
        </>
      }
      title={props.title}
    >
      <form action={previewing ? undefined : saveAnswerAction} className={styles.sitting} id="question-form" onSubmit={onSubmit}>
        <input name="attemptId" type="hidden" value={attemptId} />
        <input name="questionId" type="hidden" value={question.id} />
        <input name="current" type="hidden" value={question.number} />
        <input name="next" type="hidden" value={next?.number ?? question.number} />
        {props.returnTo ? <input name="returnTo" type="hidden" value={props.returnTo} /> : null}

        <main className={styles.main}>
          {props.sections.length > 0 ? (
            <div aria-label="Sections" className={styles.sectionBar} role="group">
              {props.sections.map((section) => {
                const current = section.state === "current" || section.id === shownSection?.id;
                const className = `${styles.tab} ${current ? styles.tabCurrent : section.state === "done" ? styles.tabDone : ""}`;
                const first = freeSections ? questions.findIndex((entry) => entry.sectionId === section.id) : -1;
                const sub = section.sub ? <span className={styles.tabSub}>{section.sub}</span> : null;
                // type="button": a submit here would come before "Save and next"
                // in the form and become what Enter presses in an answer box.
                return first >= 0 ? (
                  <button aria-current={current ? "step" : undefined} className={className} key={section.id} onClick={() => go(first)} type="button">
                    {section.title}
                    {sub}
                  </button>
                ) : (
                  <span aria-current={current ? "step" : undefined} className={className} key={section.id}>
                    {section.title}
                    {sub}
                  </span>
                );
              })}
            </div>
          ) : null}

          <div className={styles.banners}>
            {props.proctored ? <ProctorWatch attemptId={attemptId} /> : null}
            {notice ? <p className="notice notice--error">{notice}</p> : null}
            {previewing ? <p className="notice" role="status">Preview, nothing is saved.</p> : null}
          </div>

          <div className={styles.qhead}>
            <h2>Question {question.number}</h2>
            <span className={styles.qtags}>
              <span className={styles.tag}>{typeLabels[question.type] ?? question.type}</span>
              <span className={styles.tag}>{question.type === "essay" ? `Up to ${formatMarks(question.marks)} mark${question.marks === 1 ? "" : "s"}` : `+${formatMarks(question.marks)} if right`}</span>
              {question.type === "essay" ? null : <span className={styles.tag}>{penalised ? `-${formatMarks(props.negative.marks)} if wrong` : "No negative"}</span>}
            </span>
            <label className={styles.reviewToggle}>
              <input
                checked={draft.review}
                name="review"
                onChange={(event) => update(question.id, { ...draft, review: event.target.checked }, 0)}
                type="checkbox"
              />
              Mark for review
            </label>
          </div>

          <div className={styles.qarea}>
            <QuestionDisplay
              answer={answerControl}
              body={question.body}
              imageUrls={question.imageUrls}
              passage={passage}
              questionRef={questionPane}
              type={question.type}
            />
          </div>

          <div className={styles.actions}>
            {/* First in the form, so Enter in the answer box saves and moves on. */}
            {/* On the last question the main button finishes (owner, 2026-10-19):
                the section in a sectional paper, else the test. Both save first
                and open the same confirm as the sidebar's buttons. */}
            {next ? (
              <button className={`button button--primary button--compact ${styles.next}`} name="goto" type="submit" value={next.number}>
                Save and next
              </button>
            ) : (
              <button className={`button button--primary button--compact ${styles.next}`} name="intent" type="submit" value={props.following ? "leave" : "submit"}>
                {props.following ? "Save and go to next section" : "Save and finish"}
              </button>
            )}
            <button className="button button--secondary button--compact" name="intent" type="submit" value="clear">
              Clear response
            </button>
            <button className="button button--secondary button--compact" name="intent" type="submit" value="review-next">
              Mark for review and next
            </button>
            <span className={styles.spacer} />
            {previous ? (
              <button className={`button button--ghost button--compact ${styles.prev}`} name="goto" type="submit" value={previous.number}>
                Previous
              </button>
            ) : null}
          </div>
        </main>

        <aside className={styles.side}>
          <div className={styles.who}>
            <span aria-hidden="true" className={styles.avatar}>
              {initials(props.name)}
            </span>
            <div>
              <strong>{props.name}</strong>
              <span>{paletteTitle ?? "All questions"}</span>
            </div>
          </div>
          <div className={styles.legend}>
            <div className={styles.legendItem}>
              <span className={`${styles.cell} ${styles.answered}`}>{count(["answered", "both"])}</span>
              Answered
            </div>
            <div className={styles.legendItem}>
              <span className={styles.cell}>{count(["notAnswered", "unseen", "review"])}</span>
              Not answered
            </div>
            <div className={`${styles.legendItem} ${styles.legendWide}`}>
              <span className={`${styles.cell} ${styles.review}`}>{count(["review", "both"])}</span>
              Marked for review
            </div>
          </div>
          <p className={styles.paletteTitle}>{paletteTitle ?? "Questions"}</p>
          <div className={styles.paletteScroll}>
            <div className={styles.palette}>
              {palette.map(({ entry, position }) => (
                <button
                  aria-current={position === index ? "step" : undefined}
                  aria-label={`Question ${entry.number}: ${statusLabel[statuses[position]]}`}
                  className={`${styles.cell} ${cellClass[statuses[position]]} ${position === index ? styles.current : ""}`}
                  key={entry.id}
                  name="goto"
                  type="submit"
                  value={entry.number}
                >
                  {entry.number}
                </button>
              ))}
            </div>
          </div>
          <div className={styles.sideFoot}>
            {props.following ? (
              <button className="button button--secondary" name="intent" type="submit" value="leave">
                Next section
              </button>
            ) : null}
            <button className={styles.submit} name="intent" type="submit" value="submit">
              Submit test
            </button>
          </div>
        </aside>
        {/* Last in the form, so it is never the default button Enter presses. */}
        <button hidden id="timeup-button" name="intent" tabIndex={-1} type="submit" value="timeup" />
      </form>

      {confirm ? (
        // v9's modal, on the shared dialog classes. It is not the URL-driven
        // `Modal`: this one opens only after the answer on screen is saved, and
        // must not navigate -- the sitting lives in the browser.
        <div className="scrim scrim--modal">
          <div aria-labelledby="confirm-title" aria-modal="true" className="modal" role="dialog">
            <h2 className="panel-title" id="confirm-title">
              {confirm === "leave" ? `Leave ${props.sectionTitle}?` : "Submit the test?"}
            </h2>
            <p className="muted">
              {confirm === "leave"
                ? `You will move to ${props.following} and cannot come back to this section. Unused time does not carry over.`
                : "Once submitted, answers can't be changed."}
            </p>
            <div className={styles.stats}>
              <div className={styles.stat}>
                <strong>{count(["answered", "both"])}</strong>Answered
              </div>
              <div className={styles.stat}>
                <strong>{count(["notAnswered", "unseen", "review"])}</strong>Not answered
              </div>
              <div className={styles.stat}>
                <strong>{count(["review", "both"])}</strong>Marked
              </div>
            </div>
            {confirm === "submit" && props.following ? (
              <p className="muted">Questions in sections you have not reached count as not answered.</p>
            ) : null}
            {unsent ? (
              <p className="notice notice--error" role="alert">
                {confirm === "leave" ? "You are still in this section" : "The test was not submitted"}: you are offline, or your last
                answer has not reached the server. Check your connection and press the button again.
              </p>
            ) : null}
            <div className={styles.modalActions}>
              {previewing ? <p className="notice">Preview, nothing is saved. There is nothing to submit.</p> : <form action={confirm === "leave" ? nextSectionAction : submitAttemptAction} onSubmit={send}>
                <input name="attemptId" type="hidden" value={attemptId} />
                {props.returnTo ? <input name="returnTo" type="hidden" value={props.returnTo} /> : null}
                {confirm === "leave" ? <input name="sectionId" type="hidden" value={props.sections.find((s) => s.state === "current")?.id ?? ""} /> : null}
                <button aria-busy={sending || undefined} className={`button button--primary ${sending ? "button--pending" : ""}`} disabled={sending} type="submit">
                  {confirm === "leave" ? (sending ? "Moving on…" : "Leave section") : sending ? "Submitting…" : "Submit"}
                </button>
                {slow ? (
                  <a className="submit-slow__reload" href="">
                    Taking too long? Reload
                  </a>
                ) : null}
              </form>}
              <button className="button button--ghost" disabled={sending} onClick={() => setConfirm(null)} type="button">
                Back to questions
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </ExamFrame>
  );
}
