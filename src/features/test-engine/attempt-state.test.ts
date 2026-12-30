import { describe, expect, it } from "vitest";

import { attemptLimit, mockState, numberedSubmitted } from "./attempt-state";

const attempt = (id: number, status: "in_progress" | "submitted", courseId: number | null = null) => ({
  courseId,
  id,
  status,
  submittedAt: status === "submitted" ? `2026-12-${String(id).padStart(2, "0")}T10:00:00Z` : null,
});

describe("mockState", () => {
  it("starts before the first attempt", () => {
    expect(mockState({ attempts: [], maxAttempts: 2, requests: [] }, null)).toEqual({ kind: "start" });
  });

  it("resumes an open attempt, from any programme", () => {
    expect(mockState({ attempts: [attempt(2, "in_progress", 7), attempt(1, "submitted")], maxAttempts: 2, requests: [] }, null)).toEqual({ attemptId: 2, kind: "resume" });
  });

  it("offers the newest analysis and a retake while attempts are left", () => {
    expect(mockState({ attempts: [attempt(2, "submitted"), attempt(1, "submitted")], maxAttempts: 3, requests: [] }, null)).toEqual({ canRetake: true, kind: "done", latestId: 2, request: null });
  });

  it("says none are left at the limit", () => {
    expect(mockState({ attempts: [attempt(2, "submitted"), attempt(1, "submitted")], maxAttempts: 2, requests: [] }, null)).toMatchObject({ canRetake: false });
  });

  it("counts one programme's attempts only", () => {
    expect(mockState({ attempts: [attempt(1, "submitted", 7)], maxAttempts: 1, requests: [] }, 8)).toEqual({ kind: "start" });
  });

  it("gives one more attempt for each approved request, in that programme only", () => {
    const history = {
      attempts: [attempt(1, "submitted", 7)],
      maxAttempts: 1,
      requests: [{ courseId: 7, status: "approved" }, { courseId: 7, status: "declined" }, { courseId: 8, status: "approved" }],
    };
    expect(attemptLimit(history, 7)).toBe(2);
    expect(mockState(history, 7)).toMatchObject({ canRetake: true, request: null });
  });

  it("carries the newest request while it waits or was declined", () => {
    const at = (...statuses: string[]) =>
      mockState({ attempts: [attempt(1, "submitted")], maxAttempts: 1, requests: statuses.map((status) => ({ courseId: null, status })) }, null);
    expect(at("pending", "declined")).toMatchObject({ canRetake: false, request: "pending" });
    expect(at("declined")).toMatchObject({ canRetake: false, request: "declined" });
  });
});

describe("numberedSubmitted", () => {
  it("is newest first, numbered from the first, open ones left out", () => {
    const rows = numberedSubmitted([attempt(3, "in_progress"), attempt(1, "submitted"), attempt(2, "submitted")]);
    expect(rows.map((row) => [row.id, row.number])).toEqual([[2, 2], [1, 1]]);
  });
});
