import { attemptsIn } from "./attempt-course";
import { notOpenYet, openingLabel } from "./opening";

interface Attempt {
  courseId: number | null;
  id: number;
  status: "in_progress" | "submitted";
}

// A request for one more attempt, as far as a student's screen needs it.
export interface AttemptRequest {
  courseId: number | null;
  status: string;
}

// `attempts` and `requests` are newest first.
export interface MockHistory {
  attempts: Attempt[];
  maxAttempts: number;
  opensAt: string | null;
  requests: AttemptRequest[];
}

export type MockState =
  | { kind: "start" }
  | { kind: "not_open"; opens: string }
  | { attemptId: number; kind: "resume" }
  | { canRetake: boolean; kind: "done"; latestId: number; opens?: string; request: "declined" | "pending" | null };

// How many attempts a student has in one programme: the mock's own number, plus
// one for every request an admin approved. The database counts the same way.
export function attemptLimit({ maxAttempts, requests }: Pick<MockHistory, "maxAttempts" | "requests">, courseId: number | null): number {
  return maxAttempts + attemptsIn(requests, courseId).filter((request) => request.status === "approved").length;
}

// What a student can do with a mock. An open attempt is resumed whichever programme it was started in; the limit counts
// one programme's attempts, as the database does. The database is what refuses
// an attempt over the limit or before the opening date (`opens`, ready to
// show): this only says the truth on screen.
export function mockState(history: MockHistory, courseId: number | null, now = new Date()): MockState {
  const { attempts, requests } = history;
  const open = attempts.find((attempt) => attempt.status === "in_progress");
  if (open) return { attemptId: open.id, kind: "resume" };
  const used = attemptsIn(attempts, courseId);
  const latest = used.find((attempt) => attempt.status === "submitted");
  const opens = notOpenYet(history.opensAt, now) ? openingLabel(history.opensAt, now) : undefined;
  if (!latest) return opens ? { kind: "not_open", opens } : { kind: "start" };
  const last = attemptsIn(requests, courseId)[0]?.status;
  return {
    canRetake: used.length < attemptLimit(history, courseId),
    kind: "done",
    latestId: latest.id,
    opens,
    request: last === "pending" || last === "declined" ? last : null,
  };
}

// Submitted attempts, newest first, numbered from the first one submitted.
export function numberedSubmitted<T extends { status: string; submittedAt: string | null }>(attempts: T[]): (T & { number: number })[] {
  const submitted = attempts
    .filter((attempt) => attempt.status === "submitted")
    .sort((a, b) => Date.parse(b.submittedAt ?? "") - Date.parse(a.submittedAt ?? ""));
  return submitted.map((attempt, index) => ({ ...attempt, number: submitted.length - index }));
}
