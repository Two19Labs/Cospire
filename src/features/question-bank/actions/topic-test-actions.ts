"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { appendCurriculumItem, moduleInOrg } from "@/features/curriculum/append-item";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";
import type { ActionState } from "@/shared/ui";

import { normaliseMockText } from "../mock-form";
import {
  topicTestDurationMinutes,
  topicTestMaxAttempts,
  topicTestNegativeMarking,
  topicTestNegativeMarkingTypes,
  topicTestSectionTitle,
} from "../topic-test";
import { parseId } from "../list-params";

// Creating a module's topic test by hand from the module's Add item drawer: a
// published, unproctored, one-section `mocks` row flagged `is_topic_test`,
// appended to the module as a `test` curriculum item. The admin then adds or
// writes its questions in the existing mock editor. Nothing is left behind if
// either step fails.
export async function createTopicTestAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const admin = await requireRole("admin");
  const rawModule = formData.get("moduleId");
  const moduleId = parseId(typeof rawModule === "string" ? rawModule : undefined);
  const title = normaliseMockText(formData.get("title"));
  if (moduleId === null || !title || title.length > 160) return { error: "topic-test-failed" };
  if (!(await moduleInOrg(moduleId, admin.orgId))) return { error: "topic-test-failed" };

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("save_mock", {
    p_allow_mobile: true,
    p_duration_minutes: topicTestDurationMinutes,
    p_instructions: "",
    p_max_attempts: topicTestMaxAttempts,
    p_mock_id: null,
    p_negative_marking: Number(topicTestNegativeMarking),
    p_negative_marking_types: [...topicTestNegativeMarkingTypes],
    p_proctoring_enabled: false,
    p_sections: [{ durationMinutes: null, marks: null, questions: [], title: topicTestSectionTitle }],
    p_title: title,
  });
  if (error || data === null) return { error: "topic-test-failed" };
  const mockId = Number(data);

  const { data: flagged, error: flagError } = await supabase
    .from("mocks")
    .update({ is_topic_test: true, status: "published" })
    .eq("id", mockId)
    .select("id");
  if (flagError || (flagged ?? []).length !== 1) {
    await supabase.from("mocks").delete().eq("id", mockId);
    return { error: "topic-test-failed" };
  }

  const appended = await appendCurriculumItem(admin, { moduleId }, { refId: mockId, type: "test" });
  if (!appended) {
    await supabase.from("mocks").delete().eq("id", mockId);
    return { error: "topic-test-failed" };
  }

  revalidatePath(`/admin/modules/${moduleId}`);
  redirect(`/admin/mocks/${mockId}?notice=topic-created`);
}
