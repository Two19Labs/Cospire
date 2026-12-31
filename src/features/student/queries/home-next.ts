import "server-only";

import { getNextCourseItem } from "@/features/curriculum/queries/student-programmes";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { chooseNext, type NextCourse } from "../next-up";

// The single next thing on Home: an open mock, the next unfinished item of the
// course worked on last, or the first course when nothing has started yet.
export interface HomeNext {
  action: "Resume" | "Start";
  // The course under a lesson line.
  courseTitle?: string;
  href: string;
  kind: "lesson" | "mock" | "practice" | "start";
  title: string;
}

// Reads only this student's own rows: item_progress gives the last course they
// worked in, and attempts gives a mock still under way. Both are the session's
// own reads, so RLS decides what is visible; any failure drops the card rather
// than taking Home down with it.
export async function getHomeNext(
  studentId: string,
  courses: NextCourse[],
): Promise<HomeNext | null> {
  try {
    const supabase = await createServerSupabaseClient();
    const [progressResult, attemptResult] = await Promise.all([
      supabase
        .from("item_progress")
        .select("course_id, updated_at")
        .eq("student_id", studentId)
        .order("updated_at", { ascending: false })
        .limit(5000),
      supabase
        .from("attempts")
        .select("id, mock_id")
        .eq("status", "in_progress")
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    if (progressResult.error) throw new Error(progressResult.error.message);
    if (attemptResult.error) throw new Error(attemptResult.error.message);

    let practice = false;
    let openMock: { attemptId: number; title: string } | null = null;
    if (attemptResult.data) {
      const mockResult = await supabase
        .from("mocks")
        .select("title, is_topic_test")
        .eq("id", attemptResult.data.mock_id)
        .maybeSingle();
      practice = mockResult.data?.is_topic_test === true;
      openMock = {
        attemptId: attemptResult.data.id,
        title: mockResult.data?.title ?? "Mock test",
      };
    }

    const choice = chooseNext({
      courses,
      openMock,
      progress: (progressResult.data ?? []).map((row) => ({
        courseId: row.course_id,
        updatedAt: row.updated_at,
      })),
    });
    if (!choice) return null;

    if (choice.kind === "mock") {
      return {
        action: "Resume",
        href: `/student/attempts/${choice.attemptId}`,
        kind: practice ? "practice" : "mock",
        title: `Resume ${choice.title}`,
      };
    }
    if (choice.kind === "course-start") {
      return {
        action: "Start",
        href: `/student/programmes/${choice.courseId}`,
        kind: "start",
        title: `Start ${choice.courseTitle}`,
      };
    }

    const item = await getNextCourseItem(choice.courseId, studentId);
    if (!item) return null;
    return {
      action: "Resume",
      courseTitle: choice.courseTitle,
      href: item.href,
      kind: "lesson",
      title: `Continue: ${item.title}`,
    };
  } catch {
    return null;
  }
}
