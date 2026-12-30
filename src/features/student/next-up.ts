// Pure rule for Home's next-step card. Kept out of `queries/` because that is
// `server-only` and unreachable from a unit test.

export interface NextCourse {
  complete: number;
  id: number;
  title: string;
  total: number;
}

export interface NextProgress {
  courseId: number;
  updatedAt: string;
}

export interface OpenMock {
  attemptId: number;
  title: string;
}

export type NextChoice =
  | { attemptId: number; kind: "mock"; title: string }
  | { courseId: number; courseTitle: string; kind: "course-start" }
  | { courseId: number; courseTitle: string; kind: "lesson" };

// What the student should do next:
// 1. A mock sitting under way comes first.
// 2. With no progress at all, start the first course.
// 3. Otherwise continue the first unfinished item of the course worked on
//    last; if that course is finished, the first unfinished course in order.
//    A course with no progress rows yet is started from its course page.
// 4. When every course is finished, there is no card.
export function chooseNext(input: {
  courses: NextCourse[];
  openMock: OpenMock | null;
  progress: NextProgress[];
}): NextChoice | null {
  const { courses, openMock, progress } = input;
  if (openMock) return { attemptId: openMock.attemptId, kind: "mock", title: openMock.title };
  if (courses.length === 0) return null;

  const unfinished = (course: NextCourse) => course.total > 0 && course.complete < course.total;

  if (progress.length === 0) {
    const first = courses.find(unfinished);
    return first ? { courseId: first.id, courseTitle: first.title, kind: "course-start" } : null;
  }

  let latest = progress[0];
  for (const row of progress) {
    if (row.updatedAt > latest.updatedAt) latest = row;
  }
  const touched = new Set(progress.map((row) => row.courseId));
  const last = courses.find((course) => course.id === latest.courseId);

  const target = (last && unfinished(last) ? last : null) ?? courses.find(unfinished);
  if (!target) return null;

  if (!touched.has(target.id)) {
    return { courseId: target.id, courseTitle: target.title, kind: "course-start" };
  }
  return { courseId: target.id, courseTitle: target.title, kind: "lesson" };
}
