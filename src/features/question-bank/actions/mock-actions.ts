"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import type { ActionState } from "../action-state";
import { mapSectionSlots, normaliseMockText, parseMarks, parsePositiveInteger, parseSectionOrder, parseSectionSlot } from "../mock-form";

function fail(mockId: number | null, code: string): ActionState {
  if (mockId !== null) return { error: code };
  redirect(`/admin/mocks/new?error=${code}`);
}

// D41. Publishing, and returning a mock to a draft. Its own action because it
// is one field: the builder's save is refused outright once a mock has been
// attempted, and publishing must not be refused with it.
//
// The visibility itself is the database's (`private.mock_is_published`, AND-ed
// into `private.student_has_mock_grant`). This only moves the column, and the
// database also refuses the one move that would hide a student's own result.
export async function setMockStatusAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const mockId = parsePositiveInteger(formData.get("mockId"), Number.MAX_SAFE_INTEGER);
  const raw = formData.get("status");
  const status = raw === "draft" || raw === "published" ? raw : null;
  if (mockId === null || status === null) return fail(mockId, "invalid");

  const supabase = await createServerSupabaseClient();
  // `select` so a row filtered away by RLS is a refusal rather than a silent
  // success: PostgREST reports an update matching nothing as no error at all.
  const { data, error } = await supabase
    .from("mocks")
    .update({ status })
    .eq("id", mockId)
    .select("id")
    .maybeSingle();
  // 42501 from `private.guard_mock_publish_change`: this mock has attempts.
  if (error?.code === "42501") return fail(mockId, "unpublish-attempted");
  if (error || !data) return fail(mockId, "status-failed");

  revalidatePath("/admin/mocks");
  revalidatePath(`/admin/mocks/${mockId}`);
  return { notice: status === "published" ? "published" : "drafted" };
}

export async function saveMockAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const rawId = formData.get("mockId");
  const mockId = rawId === null || rawId === "" ? null : parsePositiveInteger(rawId, Number.MAX_SAFE_INTEGER);
  if (rawId !== null && rawId !== "" && mockId === null) return fail(null, "invalid");

  const title = normaliseMockText(formData.get("title"));
  const instructions = typeof formData.get("instructions") === "string" ? String(formData.get("instructions")).trim() : "";
  const duration = parsePositiveInteger(formData.get("durationMinutes"), 1440);
  const maxAttempts = parsePositiveInteger(formData.get("maxAttempts"), 100);
  const negativeRaw = formData.get("negativeMarking");
  const negative = typeof negativeRaw === "string" && /^\d+(?:\.\d{1,2})?$/.test(negativeRaw.trim()) ? Number(negativeRaw) : NaN;
  if (!title || title.length > 160 || duration === null || maxAttempts === null || !Number.isFinite(negative) || negative < 0 || negative > 100) {
    return fail(mockId, "invalid");
  }

  // Marks belong to the mock (D19): one value for the whole mock, which a
  // section may override. Blank keeps each question's own marks.
  const mockMarks = parseMarks(formData.get("marks"));
  if (mockMarks === undefined) return fail(mockId, "marks");

  // Sections are kept whatever the timing (owner, 2026-10-19): the timing only
  // decides whether they carry minutes. Overall timing with no section titled is
  // the one implicit "All questions" section it always was.
  const timingMode = formData.get("timingMode") === "sectional" ? "sectional" : "overall";
  const sections: Array<{ title: string; durationMinutes: number | null; marks: number | null; questions: number[] }> = [];

  // A question's dropdown posts the SLOT it was drawn from -- "Section 3" is
  // slot 2 whether or not slots 0 and 1 were filled in. Blank slots are dropped
  // here, so slot and position part company the moment one is left empty, and
  // mapping one to the other by position files questions into the wrong section
  // or fails the save with "One or more selected questions are unavailable."
  const slotOfSection: number[] = [];
  // Step 2's drag order. The slots are read in it, so the saved sort_order
  // follows; the database rewrites every section in one transaction.
  const slotOrder = parseSectionOrder(formData.get("sectionOrder"));
  if (slotOrder === null) return fail(mockId, "sections");
  for (const index of slotOrder) {
    const sectionTitle = normaliseMockText(formData.get(`sectionTitle_${index}`));
    if (!sectionTitle) continue;
    const sectionDuration = timingMode === "overall" ? null : parsePositiveInteger(formData.get(`sectionDuration_${index}`), 1440);
    if (timingMode === "sectional" && sectionDuration === null) return fail(mockId, "sections");
    const sectionMarks = parseMarks(formData.get(`sectionMarks_${index}`));
    if (sectionMarks === undefined) return fail(mockId, "marks");
    slotOfSection.push(index);
    sections.push({ title: sectionTitle, durationMinutes: sectionDuration, marks: sectionMarks ?? mockMarks, questions: [] });
  }
  const implicit = timingMode === "overall" && sections.length === 0;
  if (implicit) sections.push({ title: "All questions", durationMinutes: null, marks: mockMarks, questions: [] });
  const sectionBySlot = mapSectionSlots(slotOfSection);
  if (sections.length === 0) return fail(mockId, "sections");
  if (timingMode === "sectional" && sections.reduce((sum, section) => sum + (section.durationMinutes ?? 0), 0) !== duration) {
    return fail(mockId, "duration");
  }

  const rootIds = formData.getAll("questionId").map((value) => parsePositiveInteger(value, Number.MAX_SAFE_INTEGER));
  if (rootIds.some((value) => value === null)) return fail(mockId, "questions");
  const uniqueRoots = [...new Set(rootIds as number[])];
  const supabase = await createServerSupabaseClient();
  if (uniqueRoots.length > 0) {
    const { data: roots, error: rootError } = await supabase
      .from("questions")
      .select("id,type,archived_at")
      .in("id", uniqueRoots)
      .is("parent_id", null);
    if (rootError || !roots || roots.length !== uniqueRoots.length) return fail(mockId, "questions");
    // Archived separately from missing: a question archived after it was picked
    // is the one case the author can fix from the screen, and it needs to say so
    // rather than read as "unavailable".
    if (roots.some((row) => row.archived_at !== null)) return fail(mockId, "archived");
    const stimulusIds = roots.filter((row) => row.type === "di_stimulus").map((row) => row.id);
    const childrenByParent = new Map<number, number[]>();
    if (stimulusIds.length > 0) {
      const { data: children, error: childError } = await supabase
        .from("questions")
        .select("id,parent_id,archived_at")
        .in("parent_id", stimulusIds)
        .order("id");
      if (childError) return fail(mockId, "questions");
      if ((children ?? []).some((row) => row.archived_at !== null)) return fail(mockId, "archived");
      for (const child of children ?? []) {
        if (child.parent_id === null) continue;
        childrenByParent.set(child.parent_id, [...(childrenByParent.get(child.parent_id) ?? []), child.id]);
      }
    }
    for (const rootId of uniqueRoots) {
      // Absent or malformed reads as a refusal, never as section one: a missing
      // field means the post did not come from the form as rendered, and
      // silently filing the question somewhere is worse than saying no.
      const slot = implicit ? 0 : parseSectionSlot(formData.get(`questionSection_${rootId}`));
      const target = implicit ? 0 : (slot === null ? undefined : sectionBySlot.get(slot));
      if (target === undefined) return fail(mockId, "section-missing");
      sections[target].questions.push(rootId, ...(childrenByParent.get(rootId) ?? []));
    }
  }

  const negativeTypes = ["mcq", "mcq_multi", "numerical"].filter((type) => formData.get(`negative_${type}`) === "on");
  const { data, error } = await supabase.rpc("save_mock", {
    p_allow_mobile: formData.get("allowMobile") === "on",
    p_duration_minutes: duration,
    p_instructions: instructions,
    p_max_attempts: maxAttempts,
    p_mock_id: mockId,
    p_negative_marking: negative,
    p_negative_marking_types: negativeTypes,
    p_proctoring_enabled: formData.get("proctoringEnabled") === "on",
    p_sections: sections,
    p_title: title,
  });
  // 42501 from the test engine's guard: this mock has been attempted, so its
  // paper is fixed (see 20260926103000_test_engine_attempts.sql).
  if (error || data === null) return fail(mockId, error?.code === "23514" ? "structure" : error?.code === "42501" ? "attempted" : "failed");
  revalidatePath("/admin/mocks");
  if (mockId !== null) {
    revalidatePath(`/admin/mocks/${mockId}`);
    return { notice: "saved" };
  }
  redirect(`/admin/mocks/${data}?notice=saved`);
}
