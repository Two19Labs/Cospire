"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";
import type { ActionState } from "@/shared/ui/action-state";

interface ReportFormState extends ActionState {
  values?: Record<string, string>;
}

const componentInputNames = new Set([
  "actionPlan", "developmentAreas", "nextStep", "readinessTag", "score", "strengths", "timeline",
]);

function rejectedReportForm(formData: FormData, error: string, operation: "save" | "release"): ReportFormState {
  const values: Record<string, string> = {};
  for (const [name, value] of formData) {
    const accepted = operation === "release"
      ? name === "closingNote" || name === "overallLevel"
      : componentInputNames.has(name) || /^metric(?:Note|Score)_\d+$/.test(name);
    if (accepted && typeof value === "string") values[name] = value.slice(0, 20000);
  }
  return { error, values };
}

function positiveId(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function optionalText(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function score(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 10 ? parsed : null;
}

export async function createReportAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const mentor = await requireRole("mentor");
  const runId = positiveId(formData.get("runId"));
  const templateId = positiveId(formData.get("templateId"));
  if (runId === null || templateId === null) return { error: "invalid-request" };

  const supabase = await createServerSupabaseClient();
  const { data: run, error: runError } = await supabase
    .from("ars_process_runs")
    .select("student_id, completed_at")
    .eq("id", runId)
    .maybeSingle();
  if (runError || !run?.completed_at) return { error: "run-unavailable" };

  const { data, error } = await supabase
    .from("ars_reports")
    .insert({
      org_id: mentor.orgId,
      run_id: runId,
      student_id: run.student_id,
      template_id: templateId,
    })
    .select("id")
    .single();
  if (error || !data) return { error: "create-failed" };
  redirect(`/mentor/reports/${data.id}`);
}

export async function saveReportComponentAction(_state: ReportFormState | null, formData: FormData): Promise<ReportFormState> {
  const mentor = await requireRole("mentor");
  const reportId = positiveId(formData.get("reportId"));
  const templateComponentId = positiveId(formData.get("templateComponentId"));
  const componentScore = score(formData.get("score"));
  const readinessTag = optionalText(formData.get("readinessTag"));
  if (reportId === null || templateComponentId === null || componentScore === null || !readinessTag) {
    return rejectedReportForm(formData, "invalid-component", "save");
  }

  const supabase = await createServerSupabaseClient();
  const { data: definition, error: definitionError } = await supabase
    .from("ars_report_template_components")
    .select("metric_names, metric_has_scores, metric_has_notes")
    .eq("id", templateComponentId)
    .maybeSingle();
  if (definitionError || !definition || !Array.isArray(definition.metric_names)) {
    return rejectedReportForm(formData, "save-failed", "save");
  }

  const metrics: Array<Record<string, string | number | null>> = [];
  for (const [index, rawName] of definition.metric_names.entries()) {
    if (typeof rawName !== "string") continue;
    metrics.push({
      name: rawName,
      note: definition.metric_has_notes
        ? optionalText(formData.get(`metricNote_${index}`))
        : null,
      score: definition.metric_has_scores
        ? score(formData.get(`metricScore_${index}`))
        : null,
    });
  }

  const payload = {
    action_plan: optionalText(formData.get("actionPlan")),
    development_areas: optionalText(formData.get("developmentAreas")),
    metrics,
    next_step: optionalText(formData.get("nextStep")),
    readiness_tag: readinessTag,
    score: componentScore,
    strengths: optionalText(formData.get("strengths")),
    timeline: optionalText(formData.get("timeline")),
  };

  const { data: existing, error: lookupError } = await supabase
    .from("ars_report_components")
    .select("id")
    .eq("report_id", reportId)
    .eq("template_component_id", templateComponentId)
    .maybeSingle();
  if (lookupError) return rejectedReportForm(formData, "save-failed", "save");

  const result = existing
    ? await supabase.from("ars_report_components").update(payload).eq("id", existing.id).select("id")
    : await supabase.from("ars_report_components").insert({
        ...payload,
        org_id: mentor.orgId,
        report_id: reportId,
        template_component_id: templateComponentId,
      }).select("id");

  if (result.error || (result.data ?? []).length !== 1) {
    return rejectedReportForm(formData, "save-failed", "save");
  }
  revalidatePath(`/mentor/reports/${reportId}`);
  return { notice: "saved" };
}

export async function releaseReportAction(_state: ReportFormState | null, formData: FormData): Promise<ReportFormState> {
  await requireRole("mentor");
  const reportId = positiveId(formData.get("reportId"));
  if (reportId === null) return rejectedReportForm(formData, "release-failed", "release");

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("ars_reports")
    .update({
      closing_note: optionalText(formData.get("closingNote")),
      overall_level: optionalText(formData.get("overallLevel")),
      status: "released",
    })
    .eq("id", reportId)
    .select("id");

  if (error || (data ?? []).length !== 1) return rejectedReportForm(formData, "release-failed", "release");
  revalidatePath("/mentor");
  revalidatePath("/student");
  revalidatePath(`/mentor/reports/${reportId}`);
  return { notice: "released" };
}
