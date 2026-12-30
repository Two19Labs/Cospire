"use server";

import { revalidatePath } from "next/cache";

import { requireProfile } from "@/features/auth/guards";
import { parsePositiveId } from "@/features/curriculum/curriculum";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";
import type { ActionState } from "@/shared/ui/action-state";

import { isSchedulePath, parseScheduleTable, scheduleBucket, scheduleTextMaxLength } from "../schedule";

// Save or remove a course's schedule, as the signed-in admin or mentor: the
// policies on `course_schedules` and its bucket decide who may. The browser has
// already put a new file in the bucket and sends only its path.
export async function saveScheduleAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const profile = await requireProfile();
  const courseId = parsePositiveId(formData.get("courseId"));
  if (courseId === null || profile.role === "student") return { error: "schedule-failed" };

  const supabase = await createServerSupabaseClient();
  const bucket = supabase.storage.from(scheduleBucket);
  const sent = formData.get("filePath");
  const uploaded = typeof sent === "string" && isSchedulePath(sent, profile.orgId, courseId) ? sent : null;
  // A refused save leaves no file behind.
  const refuse = async (error: string): Promise<ActionState> => {
    if (uploaded) await bucket.remove([uploaded]);
    return { error };
  };

  const current = await supabase.from("course_schedules").select("file_path, file_name").eq("course_id", courseId).maybeSingle();
  if (current.error) return refuse("schedule-failed");

  const remove = formData.get("remove") === "yes";
  const raw = formData.get("table");
  // Only the ends are trimmed, and not of tabs: an empty first cell is a cell.
  const text = typeof raw === "string" ? raw.replace(/\r\n?/g, "\n").replace(/^\n+|\s+$/g, "") : "";
  if (text.length > scheduleTextMaxLength) return refuse("schedule-long");
  const table = parseScheduleTable(text).length > 0 ? text : null;

  const name = formData.get("fileName");
  const file = uploaded
    ? { file_name: (typeof name === "string" ? name.trim() : "").slice(0, 200) || "Schedule", file_path: uploaded }
    : formData.get("keepFile") === "on" && current.data
      ? current.data
      : { file_name: null, file_path: null };

  if (!remove && !table && !file.file_path) return refuse("schedule-empty");

  const { data, error } = remove
    ? await supabase.from("course_schedules").delete().eq("course_id", courseId).select("course_id")
    : await supabase
        .from("course_schedules")
        .upsert({ ...file, course_id: courseId, org_id: profile.orgId, table_text: table, updated_by: profile.id })
        .select("course_id");
  if (error || data.length !== 1) return refuse("schedule-failed");

  // ponytail: a failed removal, or a deleted course, leaves a private file nobody can open.
  const previous = current.data?.file_path;
  if (previous && (remove || previous !== file.file_path)) await bucket.remove([previous]);
  revalidatePath(`/admin/courses/${courseId}`);
  revalidatePath("/mentor/students/schedules");
  return { notice: remove ? "schedule-removed" : "schedule-saved" };
}
