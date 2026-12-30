import { attemptsIn } from "./attempt-course";

interface Attempt {
  courseId: number | null;
  id: number;
  status: "in_progress" | "submitted";
}

export type MockState =
  | { kind: "start" }
  | { attemptId: number; kind: "resume" }
  | { canRetake: boolean; kind: "done"; latestId: number };

// What a student can do with a mock. `attempts` is newest first. An open
// attempt is resumed whichever programme it was started in; the limit counts
// one programme's attempts, as the database does. The database is what refuses
// an attempt over the limit: this only says the truth on screen.
export function mockState(attempts: Attempt[], maxAttempts: number, courseId: number | null): MockState {
  const open = attempts.find((attempt) => attempt.status === "in_progress");
  if (open) return { attemptId: open.id, kind: "resume" };
  const used = attemptsIn(attempts, courseId);
  const latest = used.find((attempt) => attempt.status === "submitted");
  if (!latest) return { kind: "start" };
  return { canRetake: used.length < maxAttempts, kind: "done", latestId: latest.id };
}

// Submitted attempts, newest first, numbered from the first one submitted.
export function numberedSubmitted<T extends { status: string; submittedAt: string | null }>(attempts: T[]): (T & { number: number })[] {
  const submitted = attempts
    .filter((attempt) => attempt.status === "submitted")
    .sort((a, b) => Date.parse(b.submittedAt ?? "") - Date.parse(a.submittedAt ?? ""));
  return submitted.map((attempt, index) => ({ ...attempt, number: submitted.length - index }));
}
