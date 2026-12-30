"use server";

import { revalidatePath } from "next/cache";

import { requireRole } from "@/features/auth/guards";
import { parseId } from "@/features/question-bank/list-params";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";
import type { ActionState } from "@/shared/ui";

function idFrom(formData: FormData, name: string): number | null {
  const raw = formData.get(name);
  return parseId(typeof raw === "string" ? raw : undefined);
}

// A student who has used every attempt asks for one more. The database checks
// that they have (`attempt_requests_insert_own`) and keeps one waiting request
// at a time, so a second click changes nothing.
export async function requestAttemptAction(_previous: ActionState | null, formData: FormData): Promise<ActionState> {
  const student = await requireRole("student");
  const mockId = idFrom(formData, "mockId");
  if (mockId === null) return { error: "failed" };

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from("attempt_requests")
    .insert({ course_id: idFrom(formData, "courseId"), mock_id: mockId, org_id: student.orgId, student_id: student.id });
  if (error && error.code !== "23505") return { error: "failed" };

  revalidatePath("/student", "layout");
  return { notice: "requested" };
}

// An admin's answer, given once. One approved request is one extra attempt;
// `guard_attempt_write` adds them to the mock's limit.
export async function decideAttemptRequestAction(_previous: ActionState | null, formData: FormData): Promise<ActionState> {
  const admin = await requireRole("admin");
  const id = idFrom(formData, "requestId");
  const decision = formData.get("decision");
  if (id === null || (decision !== "approved" && decision !== "declined")) return { error: "failed" };

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("attempt_requests")
    .update({ decided_at: new Date().toISOString(), decided_by: admin.id, status: decision })
    .eq("id", id)
    .eq("status", "pending")
    .select("id");
  if (error) return { error: "failed" };

  revalidatePath("/admin");
  return data.length === 1 ? { notice: decision } : { error: "decided" };
}
