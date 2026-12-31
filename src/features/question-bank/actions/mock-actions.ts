"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { parseOpening } from "@/features/test-engine/opening";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import type { ActionState } from "@/shared/ui";
import { getMock } from "../queries/mock-builder";
import { mapSectionSlots, maxEditableMockSections, maxMockMessage, normaliseMockText, parseMarks, parsePositiveInteger, parseSectionOrder, parseSectionSlot } from "../mock-form";
import { mergeTopicTestSections, topicTestDurationMinutes } from "../topic-test";

function fail(code: string): ActionState {
  return { error: code };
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
  if (mockId === null || status === null) return fail("invalid");

  const supabase = await createServerSupabaseClient();
  if (status === "published") {
    const { count } = await supabase
      .from("mock_questions")
      .select("question_id", { count: "exact", head: true })
      .eq("mock_id", mockId);
    if (!count) return fail("publish-empty");
  }
  // `select` so a row filtered away by RLS is a refusal rather than a silent
  // success: PostgREST reports an update matching nothing as no error at all.
  const { data, error } = await supabase
    .from("mocks")
    .update({ status })
    .eq("id", mockId)
    .eq("is_topic_test", false)
    .select("id")
    .maybeSingle();
  // 42501 from `private.guard_mock_publish_change`: this mock has attempts.
  if (error?.code === "42501") return fail("unpublish-attempted");
  if (error || !data) return fail("status-failed");

  revalidatePath("/admin/mocks");
  revalidatePath(`/admin/mocks/${mockId}`);
  return { notice: status === "published" ? "published" : "drafted" };
}

type MockPart = "settings" | "questions";

export async function saveMockPartAction(part: MockPart, id: number, _state: ActionState | null, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const value = await getMock(id);
  const sections = value.isTopicTest ? mergeTopicTestSections(value.sections) : value.sections;
  // The settings form posts the sections and their timer. A topic test's form
  // shows neither, and a question change leaves both as saved.
  const posted = part === "settings" && !value.isTopicTest;
  if ((posted || part === "questions") && formData.get("sectionVersion") !== value.sections.map((section) => section.id).join(",")) {
    return { error: "paper-changed" };
  }

  if (part === "questions") {
    formData.set("title", value.title);
    formData.set("instructions", value.instructions);
    formData.set("maxAttempts", String(value.maxAttempts));
    formData.set("negativeMarking", value.negativeMarking);
    if (value.allowMobile) formData.set("allowMobile", "on");
    else formData.delete("allowMobile");
    if (value.proctoringEnabled) formData.set("proctoringEnabled", "on");
    else formData.delete("proctoringEnabled");
    for (const type of ["mcq", "mcq_multi", "numerical"]) {
      if (value.negativeMarkingTypes.includes(type)) formData.set(`negative_${type}`, "on");
      else formData.delete(`negative_${type}`);
    }
    formData.delete("marks");
  }

  if (value.isTopicTest) {
    // A topic test is one untimed section, never proctored: keep those fixed
    // whatever the form posted, so the database check always holds.
    formData.set("durationMinutes", String(topicTestDurationMinutes));
    formData.delete("proctoringEnabled");
  } else if (part === "questions") {
    formData.set("durationMinutes", String(value.durationMinutes));
  }

  if (!posted) {
    const sectional = sections.some((section) => section.durationMinutes !== null);
    const commonMarks = sections.every((section) => section.marks === sections[0]?.marks);
    formData.set("timingMode", sectional ? "sectional" : "overall");
    formData.delete("sectionOrder");
    for (let slot = sections.length; slot < maxEditableMockSections; slot++) {
      formData.delete(`sectionTitle_${slot}`);
      formData.delete(`sectionDuration_${slot}`);
      formData.delete(`sectionMarks_${slot}`);
    }
    sections.forEach((section, index) => {
      formData.set(`sectionTitle_${index}`, section.title);
      formData.set(`sectionDuration_${index}`, String(section.durationMinutes ?? ""));
      formData.set(`sectionMarks_${index}`, String(part === "settings" && commonMarks ? "" : section.marks ?? ""));
    });
  }

  const result = await saveMock(id, formData, part === "questions" ? undefined : sections.map((section) => section.paperIds));
  return "createdId" in result ? { error: "failed" } : result;
}

// The mock page's one Save: the settings, then the opening date and the message
// shown after a student's first attempt (empty removes either). Separate writes,
// so a failure after the first is reported as exactly that. `messageOnly` is what the page posts once
// students have sat the mock and the settings are fixed.
export async function saveMockSettingsAction(id: number, state: ActionState | null, formData: FormData): Promise<ActionState> {
  const profile = await requireRole("admin");
  const raw = formData.get("message");
  const message = typeof raw === "string" ? raw.replace(/\r\n/g, "\n").trim() : "";
  if (message.length > maxMockMessage) return fail("message-long");
  const opensAt = parseOpening(formData.get("opensAt"));
  if (opensAt === undefined) return fail("opens");
  const messageOnly = formData.get("messageOnly") === "1";
  if (!messageOnly) {
    const result = await saveMockPartAction("settings", id, state, formData);
    if (result.error) return result;
  }

  const supabase = await createServerSupabaseClient();
  // A form loaded before the opening date existed posts none: leave it alone.
  if (formData.has("opensAt")) {
    const { data, error: opensError } = await supabase.from("mocks").update({ opens_at: opensAt }).eq("id", id).select("id");
    if (opensError || data.length === 0) return fail(messageOnly ? "message-failed" : "message-half");
  }
  const { error } = message
    ? await supabase.from("mock_messages").upsert({ body: message, mock_id: id, org_id: profile.orgId })
    : await supabase.from("mock_messages").delete().eq("mock_id", id);
  if (error) return fail(messageOnly ? "message-failed" : "message-half");
  revalidatePath(`/admin/mocks/${id}`);
  return { notice: messageOnly ? "message-saved" : "saved" };
}

export async function saveMockAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const result = await saveMock(null, formData);
  if ("createdId" in result) redirect(`/admin/mocks/${result.createdId}?notice=saved`);
  return result;
}

async function saveMock(mockId: number | null, formData: FormData, savedPaper?: number[][]): Promise<ActionState | { createdId: number }> {
  const title = normaliseMockText(formData.get("title"));
  const instructions = typeof formData.get("instructions") === "string" ? String(formData.get("instructions")).trim() : "";
  const duration = parsePositiveInteger(formData.get("durationMinutes"), 1440);
  const maxAttempts = parsePositiveInteger(formData.get("maxAttempts"), 100);
  const negativeRaw = formData.get("negativeMarking");
  const negative = typeof negativeRaw === "string" && /^\d+(?:\.\d{1,2})?$/.test(negativeRaw.trim()) ? Number(negativeRaw) : NaN;
  if (!title || title.length > 160 || duration === null || maxAttempts === null || !Number.isFinite(negative) || negative < 0 || negative > 100) {
    return fail("invalid");
  }

  // Marks belong to the mock (D19): one value for the whole mock, which a
  // section may override. Blank keeps each question's own marks.
  const mockMarks = parseMarks(formData.get("marks"));
  if (mockMarks === undefined) return fail("marks");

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
  const slotOrder = parseSectionOrder(formData.get("sectionOrder"), maxEditableMockSections);
  if (slotOrder === null) return fail("sections");
  for (const index of slotOrder) {
    const sectionTitle = normaliseMockText(formData.get(`sectionTitle_${index}`));
    if (!sectionTitle) continue;
    const sectionDuration = timingMode === "overall" ? null : parsePositiveInteger(formData.get(`sectionDuration_${index}`), 1440);
    if (timingMode === "sectional" && sectionDuration === null) return fail("sections");
    const sectionMarks = parseMarks(formData.get(`sectionMarks_${index}`));
    if (sectionMarks === undefined) return fail("marks");
    slotOfSection.push(index);
    sections.push({ title: sectionTitle, durationMinutes: sectionDuration, marks: sectionMarks ?? mockMarks, questions: [] });
  }
  const implicit = timingMode === "overall" && sections.length === 0;
  if (implicit) sections.push({ title: "All questions", durationMinutes: null, marks: mockMarks, questions: [] });
  const sectionBySlot = mapSectionSlots(slotOfSection);
  if (sections.length === 0) return fail("sections");
  if (timingMode === "sectional" && sections.reduce((sum, section) => sum + (section.durationMinutes ?? 0), 0) !== duration) {
    return fail("duration");
  }

  if (savedPaper) {
    if (savedPaper.some((ids, slot) => ids.length && !sectionBySlot.has(slot) && !(implicit && slot === 0))) {
      return fail("section-missing");
    }
    for (const [slot, ids] of savedPaper.entries()) {
      const position = implicit && slot === 0 ? 0 : sectionBySlot.get(slot);
      if (position !== undefined) sections[position].questions = ids;
    }
  }
  const rootIds = (savedPaper ? [] : formData.getAll("questionId")).map((value) => parsePositiveInteger(value, Number.MAX_SAFE_INTEGER));
  if (rootIds.some((value) => value === null)) return fail("questions");
  const uniqueRoots = [...new Set(rootIds as number[])];
  const supabase = await createServerSupabaseClient();
  if (uniqueRoots.length > 0) {
    const { data: roots, error: rootError } = await supabase
      .from("questions")
      .select("id,type,archived_at")
      .in("id", uniqueRoots)
      .is("parent_id", null);
    if (rootError || !roots || roots.length !== uniqueRoots.length) return fail("questions");
    // Archived separately from missing: a question archived after it was picked
    // is the one case the author can fix from the screen, and it needs to say so
    // rather than read as "unavailable".
    if (roots.some((row) => row.archived_at !== null)) return fail("archived");
    const stimulusIds = roots.filter((row) => row.type === "di_stimulus").map((row) => row.id);
    const childrenByParent = new Map<number, number[]>();
    if (stimulusIds.length > 0) {
      const { data: children, error: childError } = await supabase
        .from("questions")
        .select("id,parent_id,archived_at")
        .in("parent_id", stimulusIds)
        .order("id");
      if (childError) return fail("questions");
      if ((children ?? []).some((row) => row.archived_at !== null)) return fail("archived");
      for (const child of children ?? []) {
        if (child.parent_id === null) continue;
        childrenByParent.set(child.parent_id, [...(childrenByParent.get(child.parent_id) ?? []), child.id]);
      }
    }
    for (const rootId of uniqueRoots) {
      // Absent or malformed reads as a refusal, never as section one: a missing
      // field means the post did not come from the form as rendered, and
      // silently filing the question somewhere is worse than saying no.
      const slot = implicit ? 0 : parseSectionSlot(formData.get(`questionSection_${rootId}`), maxEditableMockSections);
      const target = implicit ? 0 : (slot === null ? undefined : sectionBySlot.get(slot));
      if (target === undefined) return fail("section-missing");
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
  if (error || data === null) return fail(error?.code === "23514" ? "structure" : error?.code === "42501" ? "attempted" : "failed");
  revalidatePath("/admin/mocks");
  if (mockId !== null) {
    revalidatePath(`/admin/mocks/${mockId}`);
    return { notice: "saved" };
  }
  return { createdId: Number(data) };
}
