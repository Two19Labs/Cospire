import { describe, expect, it } from "vitest";

import { mockState, numberedSubmitted } from "./attempt-state";

const attempt = (id: number, status: "in_progress" | "submitted", courseId: number | null = null) => ({
  courseId,
  id,
  status,
  submittedAt: status === "submitted" ? `2026-12-${String(id).padStart(2, "0")}T10:00:00Z` : null,
});

describe("mockState", () => {
  it("starts before the first attempt", () => {
    expect(mockState([], 2, null)).toEqual({ kind: "start" });
  });

  it("resumes an open attempt, from any programme", () => {
    expect(mockState([attempt(2, "in_progress", 7), attempt(1, "submitted")], 2, null)).toEqual({ attemptId: 2, kind: "resume" });
  });

  it("offers the newest analysis and a retake while attempts are left", () => {
    expect(mockState([attempt(2, "submitted"), attempt(1, "submitted")], 3, null)).toEqual({ canRetake: true, kind: "done", latestId: 2 });
  });

  it("says none are left at the limit", () => {
    expect(mockState([attempt(2, "submitted"), attempt(1, "submitted")], 2, null)).toMatchObject({ canRetake: false });
  });

  it("counts one programme's attempts only", () => {
    expect(mockState([attempt(1, "submitted", 7)], 1, 8)).toEqual({ kind: "start" });
  });
});

describe("numberedSubmitted", () => {
  it("is newest first, numbered from the first, open ones left out", () => {
    const rows = numberedSubmitted([attempt(3, "in_progress"), attempt(1, "submitted"), attempt(2, "submitted")]);
    expect(rows.map((row) => [row.id, row.number])).toEqual([[2, 2], [1, 1]]);
  });
});
