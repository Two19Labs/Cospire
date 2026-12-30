"use client";

import { useActionState, useEffect, useState } from "react";

import { classWatchedEvent } from "@/features/video/class-watched";
import { SubmitButton } from "@/shared/ui";

import { rateClassAction } from "../actions/rate-class";
import { maxComment, type ClassRating } from "../rating";
import styles from "./class-ratings.module.css";
import { Star, Stars } from "./stars";

const errors = {
  failed: "Your rating could not be saved. Try again.",
  stars: "Choose one to five stars.",
};

// Below a recording, once most of it is watched: optional stars and a comment.
// Nothing shows before that, and a class already rated shows the rating.
export function RateClass({ ask, courseId, itemId, rating }: {
  ask: boolean;
  courseId: number;
  itemId: number;
  rating: ClassRating | null;
}) {
  const [state, action] = useActionState(rateClassAction, null);
  const [seen, setSeen] = useState(state);
  const [saved, setSaved] = useState(rating);
  const [editing, setEditing] = useState(false);
  const [stars, setStars] = useState(rating?.stars ?? 0);
  const [watched, setWatched] = useState(ask);
  if (state !== seen) {
    setSeen(state);
    if (state && "rating" in state) {
      setSaved(state.rating);
      setEditing(false);
    }
  }

  useEffect(() => {
    const show = () => setWatched(true);
    window.addEventListener(classWatchedEvent, show);
    return () => window.removeEventListener(classWatchedEvent, show);
  }, []);

  if (saved && !editing) {
    return (
      <div className={styles.done} role="status">
        <span>You rated this class</span>
        <Stars value={saved.stars} />
        <button className="button button--ghost button--compact" onClick={() => setEditing(true)} type="button">Change</button>
      </div>
    );
  }
  if (!watched && !saved) return null;

  return (
    <form action={action} className={styles.form}>
      <input name="courseId" type="hidden" value={courseId} />
      <input name="itemId" type="hidden" value={itemId} />
      <fieldset className={styles.choices}>
        <legend>How was this class?</legend>
        {[1, 2, 3, 4, 5].map((star) => (
          <label className={styles.choice} key={star}>
            <input checked={stars === star} className="visually-hidden" name="stars" onChange={() => setStars(star)} type="radio" value={star} />
            <Star filled={star <= stars} />
            <span className="visually-hidden">{star} {star === 1 ? "star" : "stars"}</span>
          </label>
        ))}
      </fieldset>
      {stars > 0 ? (
        <>
          <label className="field">
            <span>What made you give this rating? (optional)</span>
            <textarea className="input" defaultValue={saved?.comment ?? ""} maxLength={maxComment} name="comment" rows={2} />
          </label>
          <div className={styles.send}>
            <SubmitButton compact pendingLabel="Sending…">Send</SubmitButton>
            <span className="muted small">Only the Cospire team and your mentor can see this.</span>
          </div>
        </>
      ) : null}
      {state && "error" in state ? <p className="notice notice--error" role="alert">{errors[state.error]}</p> : null}
    </form>
  );
}
