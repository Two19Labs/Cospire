"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import type { ActionState } from "@/shared/ui/action-state";

import { parseReport, parseStatus, type ReportState } from "./support";

// Both write through the caller's own session, so RLS on `support_reports` is
// what decides: a student files only their own report, open; only an admin of
// the organisation changes a status. The checks here are for a readable error,
// not for safety.

// A help ticket (Help page) or a reported mistake (the button on every page).
// The reporter and organisation come from the session, never from the form.
export async function fileReportAction(_previous: ReportState, formData: FormData): Promise<ReportState> {
  const profile = await requireRole("student");
  const report = parseReport({ comment: formData.get("comment"), kind: formData.get("kind"), page: formData.get("page") });
  if (typeof report === "string") return { error: report, sent: false };

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("support_reports").insert({
    comment: report.comment,
    kind: report.kind,
    org_id: profile.orgId,
    page: report.page,
    reporter_id: profile.id,
  });
  return error ? { error: "That could not be sent. Try again in a moment.", sent: false } : { error: null, sent: true };
}

// A mentor's help ticket (v9 `m-help`). Always a ticket; reporter and
// organisation from the session; `support_reports_insert_own_mentor` decides.
export async function fileMentorTicketAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const profile = await requireRole("mentor");
  const report = parseReport({ comment: formData.get("comment"), kind: "ticket", page: "/mentor/help" });
  if (typeof report === "string") return { error: "invalid" };

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("support_reports").insert({
    comment: report.comment,
    kind: report.kind,
    org_id: profile.orgId,
    page: report.page,
    reporter_id: profile.id,
  });
  if (error) return { error: "failed" };
  revalidatePath("/mentor/help");
  return { notice: "sent" };
}

// Resolve or reopen one report in the current view.
export async function setReportStatusAction(_previous: ActionState | null, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const id = Number(formData.get("id"));
  const status = parseStatus(formData.get("status"));
  if (!Number.isSafeInteger(id) || id < 1 || !status) return { error: "failed" };

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.from("support_reports").update({ status }).eq("id", id).select("id");
  if (error || data?.length !== 1) return { error: "failed" };

  revalidatePath("/admin");
  revalidatePath("/admin/support");
  return { notice: status };
}
