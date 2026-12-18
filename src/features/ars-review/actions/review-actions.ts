"use server";

import { revalidatePath } from "next/cache";

import { requireRole } from "@/features/auth/guards";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import type { ReviewSaveState } from "../review-save-state";

import { parseSubmissionId } from "../queries/mentor-submissions";

export async function markSubmissionReviewedAction(_state: ReviewSaveState | null, formData: FormData): Promise<ReviewSaveState> {
  await requireRole("mentor");
  const id = parseSubmissionId(String(formData.get("submissionId") ?? ""));
  const item = String(formData.get("item") ?? "").slice(0, 100);
  if (id === null) return { error: "invalid-request", item };
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("ars_submissions").update({ status: "reviewed" }).eq("id", id).eq("status", "submitted").select("id");
  if (error || (data ?? []).length !== 1) return { error: "review-failed", item };
  revalidatePath("/mentor");
  revalidatePath(`/mentor/ars/${id}`);
  return { notice: "reviewed", item };
}

export async function recordOfflineRoundAction(_state: ReviewSaveState | null, formData: FormData): Promise<ReviewSaveState> {
  const mentor = await requireRole("mentor");
  const roundId = parseSubmissionId(String(formData.get("roundId") ?? ""));
  const studentId = String(formData.get("studentId") ?? "");
  const outcome = String(formData.get("outcome") ?? "");
  const rawNote = String(formData.get("note") ?? "");
  const note = rawNote.trim();
  const item = String(formData.get("item") ?? "").slice(0, 100);
  const fields = { item, note: rawNote.slice(0, 2000), outcome };
  if (roundId === null || !/^[0-9a-f-]{36}$/i.test(studentId) || !["completed", "passed", "needs_follow_up"].includes(outcome) || note.length > 2000) return { ...fields, error: "invalid-request" };
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("ars_submissions").insert({
    answer: { outcome, ...(note ? { note } : {}) }, org_id: mentor.orgId, round_id: roundId, status: "submitted", student_id: studentId,
  });
  if (error) return { ...fields, error: error.code === "42501" ? "earlier-round-first" : "offline-save-failed" };
  revalidatePath("/mentor");
  return { notice: "offline-recorded", item };
}
