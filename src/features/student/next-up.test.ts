import { describe, expect, it } from "vitest";

import { chooseNext, type NextCourse } from "./next-up";

const courses: NextCourse[] = [
  { complete: 2, id: 1, title: "Aptitude", total: 5 },
  { complete: 0, id: 2, title: "GD", total: 3 },
];

describe("chooseNext", () => {
  it("resumes a mock that is under way before anything else", () => {
    expect(
      chooseNext({
        courses,
        openMock: { attemptId: 9, title: "Mock 1" },
        progress: [{ courseId: 1, updatedAt: "2026-12-30T10:00:00Z" }],
      }),
    ).toEqual({ attemptId: 9, kind: "mock", title: "Mock 1" });
  });

  it("starts the first course when nothing has been started", () => {
    expect(chooseNext({ courses, openMock: null, progress: [] })).toEqual({
      courseId: 1,
      courseTitle: "Aptitude",
      kind: "course-start",
    });
  });

  it("continues the course worked on last", () => {
    expect(
      chooseNext({
        courses,
        openMock: null,
        progress: [
          { courseId: 1, updatedAt: "2026-12-29T10:00:00Z" },
          { courseId: 2, updatedAt: "2026-12-30T10:00:00Z" },
        ],
      }),
    ).toEqual({ courseId: 2, courseTitle: "GD", kind: "lesson" });
  });

  it("moves on to the first unfinished course when the last one is finished", () => {
    expect(
      chooseNext({
        courses: [
          { complete: 5, id: 1, title: "Aptitude", total: 5 },
          { complete: 0, id: 2, title: "GD", total: 3 },
        ],
        openMock: null,
        progress: [{ courseId: 1, updatedAt: "2026-12-30T10:00:00Z" }],
      }),
    ).toEqual({ courseId: 2, courseTitle: "GD", kind: "course-start" });
  });

  it("shows nothing when everything is finished", () => {
    expect(
      chooseNext({
        courses: [
          { complete: 5, id: 1, title: "Aptitude", total: 5 },
          { complete: 3, id: 2, title: "GD", total: 3 },
        ],
        openMock: null,
        progress: [{ courseId: 1, updatedAt: "2026-12-30T10:00:00Z" }],
      }),
    ).toBeNull();
  });

  it("shows nothing when there are no courses", () => {
    expect(chooseNext({ courses: [], openMock: null, progress: [] })).toBeNull();
  });
});
