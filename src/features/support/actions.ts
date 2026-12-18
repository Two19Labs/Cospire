"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { parseInboxFilters, parseReport, parseStatus, buildInboxHref, reportKinds, maxComment, type ReportState } from "./support";

// Both write through the caller's own session, so RLS on `support_reports` is
// what decides: a student files only their own report, open; only an admin of
// the organisation changes a status. The checks here are for a readable error,
// not for safety.

// A help ticket (Help page) or a reported mistake (the button on every page).
// The reporter and organisation come from the session, never from the form.
export async function fileReportAction(_previous: ReportState | null, formData: FormData): Promise<ReportState> {
  const profile = await requireRole("student");
  const rawComment = formData.get("comment");
  const comment = typeof rawComment === "string" ? rawComment.slice(0, maxComment) : "";
  const report = parseReport({ comment: rawComment, kind: formData.get("kind"), page: formData.get("page") });
  if (typeof report === "string") return { error: report, comment };

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("support_reports").insert({
    comment: report.comment,
    kind: report.kind,
    org_id: profile.orgId,
    page: report.page,
    reporter_id: profile.id,
  });
  if (error) return { error: "That could not be sent. Try again in a moment.", comment };
  if (report.kind === "ticket") revalidatePath("/student/help");
  return { notice: "sent" };
}

// A mentor's help ticket (v9 `m-help`). Always a ticket; reporter and
// organisation from the session; `support_reports_insert_own_mentor` decides.
export async function fileMentorTicketAction(_state: ReportState | null, formData: FormData): Promise<ReportState> {
  const profile = await requireRole("mentor");
  const rawComment = formData.get("comment");
  const comment = typeof rawComment === "string" ? rawComment.slice(0, maxComment) : "";
  const report = parseReport({ comment: rawComment, kind: "ticket", page: "/mentor/help" });
  if (typeof report === "string") return { error: "invalid", comment };

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("support_reports").insert({
    comment: report.comment,
    kind: report.kind,
    org_id: profile.orgId,
    page: report.page,
    reporter_id: profile.id,
  });
  if (error) return { error: "failed", comment };
  revalidatePath("/mentor/help");
  return { notice: "sent" };
}

// Resolve or reopen one report, then back to the same filtered page.
export async function setReportStatusAction(formData: FormData): Promise<void> {
  await requireRole("admin");
  const kind = reportKinds.find((entry) => entry === formData.get("view")) ?? "ticket";
  const back = parseInboxFilters(kind, {
    page: String(formData.get("page") ?? ""),
    status: String(formData.get("filter") ?? ""),
  });
  const id = Number(formData.get("id"));
  const status = parseStatus(formData.get("status"));
  if (!Number.isSafeInteger(id) || id < 1 || !status) redirect(buildInboxHref(back, "failed"));

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.from("support_reports").update({ status }).eq("id", id).select("id");
  redirect(buildInboxHref(back, !error && (data?.length ?? 0) === 1 ? status : "failed"));
}
