"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import type { Profile } from "@/features/auth/types";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { parsePositiveId } from "../curriculum";
import { getStudentSubject } from "../queries/student-programmes";
import { nextItemId } from "../student/subject-sequence";

// A student's progress on a document, text, video or test item, in the
// programme it was opened from. `item_progress_insert_own` / `_update_own` are
// the gate: the row must be the caller's own, the item must sit in that
// programme, the student must hold it, and the type must be one whose progress
// is stored (`private.student_may_record_progress`: document, text, video,
// test).
//
// Only an explicit click writes completion: videos record watch position and
// percent, documents open without completing, and "Complete and Continue" in
// the subject screen is what ticks any item done, tests included.
//
// The first completed_at is the one worth keeping, so an already-completed row
// is left alone. Otherwise the upsert updates an existing (video) row in place
// rather than ignoring it, so an item with a watch row still becomes complete.
async function recordComplete(student: Profile, courseId: number, itemId: number) {
  const supabase = await createServerSupabaseClient();

  const { data: item } = await supabase
    .from("curriculum_items")
    .select("id, type, ref_id")
    .eq("id", itemId)
    .maybeSingle();
  if (!item) return null;

  const { data: existing, error: readError } = await supabase
    .from("item_progress")
    .select("completed, completed_at")
    .eq("student_id", student.id)
    .eq("course_id", courseId)
    .eq("item_id", itemId)
    .maybeSingle();
  if (readError) return { error: readError, item };
  if (existing?.completed === true) return { error: null, item };

  const { error } = await supabase.from("item_progress").upsert(
    {
      completed: true,
      completed_at: new Date().toISOString(),
      course_id: courseId,
      item_id: itemId,
      org_id: student.orgId,
      percent: 100,
      student_id: student.id,
    },
    { onConflict: "student_id,course_id,item_id" },
  );

  return { error, item: item as { id: number; type: string } };
}

// "Complete and Continue" in the subject study screen: marks the current item
// done in this programme (tests included) and moves to the next item in the
// subject's sequence, across module boundaries. On the last item it records
// completion and stays on that item; a failed write returns to the item with
// `progress=failed`.
export async function completeAndContinueAction(formData: FormData): Promise<void> {
  const student = await requireRole("student");
  const courseId = parsePositiveId(formData.get("courseId"));
  const subjectId = parsePositiveId(formData.get("subjectId"));
  const itemId = parsePositiveId(formData.get("itemId"));
  if (courseId === null || subjectId === null || itemId === null) redirect("/student/programmes");

  const subject = await getStudentSubject(courseId, subjectId, student.id);
  if (!subject) redirect(`/student/programmes/${courseId}`);
  const item = subject.sequence.find((entry) => entry.id === itemId);
  const base = `/student/programmes/${courseId}/subjects/${subjectId}`;
  if (!item) redirect(base);

  const nextId = nextItemId(subject.sequence, itemId);
  const result = await recordComplete(student, courseId, itemId);
  if (!result || result.error) redirect(`${base}?item=${itemId}&progress=failed`);

  revalidatePath(base);
  revalidatePath(`/student/programmes/${courseId}`);
  redirect(nextId === null ? `${base}?item=${itemId}` : `${base}?item=${nextId}`);
}
