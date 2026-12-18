"use server";

import { revalidatePath } from "next/cache";
import type { ActionState } from "@/shared/ui/action-state";

import { requireRole } from "@/features/auth/guards";
import { parseIdList } from "@/features/curriculum/curriculum";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import {
  addField,
  addPage,
  addSection,
  editField,
  emptyForm,
  fieldPlaces,
  moveField,
  removeField,
  removePage,
  removeSection,
  renamePage,
  renameSection,
  reorderFields,
  setPageSubtitle,
  type BuildResult,
} from "../form-builder";
import { maxFieldsPerStep, toFormSpec, type FormSpec, type RoundMode } from "../form-schema";
import { parseRoundId, type BuilderNotice } from "../list-params";
import { validateRoundSettings } from "../round-input";

// The round builder's write side.
//
// Each exported action is one click on that screen. They all funnel through
// `saveSpec`, which loads the round, hands its form to a pure operation from
// `form-builder.ts`, and writes back only on success -- so a refused operation
// leaves the stored config exactly as it was.
//
// Written through the signed-in admin's own client, never the secret key, so
// `ars_rounds_update_admin` still decides who may write and to which
// organisation. Every argument is validated: a Server Action is a public HTTP
// endpoint and TypeScript's parameter types are erased at that boundary.

function builderPath(courseId: number, roundId: number): string {
  return `/admin/ars/${courseId}/rounds/${roundId}`;
}

function readText(formData: FormData, key: string, limit = 200): string {
  const raw = formData.get(key);
  return typeof raw === "string" ? raw.slice(0, limit) : "";
}

function readIndex(formData: FormData, key: string): number | null {
  const raw = formData.get(key);
  if (typeof raw !== "string" || !/^[0-9]{1,3}$/.test(raw)) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

// A page or field key comes back from the page that rendered it, so it is
// checked against the same pattern the schema enforces rather than trusted.
function readKey(formData: FormData, key: string): string | null {
  const raw = formData.get(key);
  return typeof raw === "string" && /^[a-z][a-z0-9_]{0,48}$/.test(raw) ? raw : null;
}

// One option per line, which is the only place that shape survives -- and only
// because a list of options genuinely is a list of lines.
function readOptions(formData: FormData): string[] {
  return readText(formData, "options", 2000)
    .split(/\r?\n/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

// Runs one operation on a round's form and stores the result. Null when it was
// saved, otherwise the sentence saying why not.
async function saveSpec(
  courseId: number,
  roundId: number,
  operate: (spec: FormSpec) => BuildResult,
): Promise<string | null> {
  const supabase = await createServerSupabaseClient();
  const { data: round, error: readError } = await supabase
    .from("ars_rounds")
    .select("id, submission_mode, config")
    .eq("id", roundId)
    .eq("course_id", courseId)
    .maybeSingle();

  // RLS filters a round outside this admin's organisation to no row, which is
  // indistinguishable from a deleted one and is meant to be.
  if (readError || !round) return "That round no longer exists.";
  // An off-platform round has no form, and its config holds the linked mock.
  if (round.submission_mode === "offline") return "That round has no form to build.";

  const existing = toFormSpec(round.config, round.submission_mode as RoundMode) ?? emptyForm;

  const result = operate(existing);
  if (!result.ok) return result.message;

  // The prompt is preserved. It predates this format and is still shown above
  // the form, so a builder edit must not silently discard it.
  const previousPrompt =
    typeof round.config === "object" && round.config !== null && !Array.isArray(round.config)
      ? (round.config as Record<string, unknown>).prompt
      : undefined;

  const { data, error } = await supabase
    .from("ars_rounds")
    .update({
      config: {
        ...(typeof previousPrompt === "string" ? { prompt: previousPrompt } : {}),
        steps: result.spec.steps,
      },
    })
    .eq("id", roundId)
    .eq("course_id", courseId)
    .select("id");

  // Row count, not the absence of an error: RLS filters a disallowed update to
  // zero rows and PostgREST reports success.
  if (error || (data ?? []).length !== 1) return "That change could not be saved.";

  revalidatePath(builderPath(courseId, roundId));
  revalidatePath(`/student/ars/${roundId}`);
  return null;
}

async function apply(
  formData: FormData,
  operate: (spec: FormSpec) => BuildResult,
  notice: BuilderNotice = "question-moved",
): Promise<ActionState & { detail?: string }> {
  await requireRole("admin");

  const courseId = parseRoundId(readText(formData, "courseId", 20));
  const roundId = parseRoundId(readText(formData, "roundId", 20));
  if (courseId === null || roundId === null) return { error: "invalid-request" };

  const refused = await saveSpec(courseId, roundId, operate);
  if (refused !== null) return { error: "refused", detail: refused };
  return { notice };
}

export async function addPageAction(_state: ActionState | null, formData: FormData): Promise<ActionState & { detail?: string }> {
  return apply(formData, (spec) => addPage(spec, readText(formData, "title")), "page-added");
}

export async function renamePageAction(_state: ActionState | null, formData: FormData): Promise<ActionState & { detail?: string }> {
  const stepKey = readKey(formData, "stepKey");
  return apply(
    formData,
    (spec) =>
      stepKey
        ? renamePage(spec, stepKey, readText(formData, "title"))
        : { ok: false, message: "That page no longer exists." },
    "page-saved",
  );
}

export async function setPageSubtitleAction(_state: ActionState | null, formData: FormData): Promise<ActionState & { detail?: string }> {
  const stepKey = readKey(formData, "stepKey");
  return apply(
    formData,
    (spec) =>
      stepKey
        ? setPageSubtitle(spec, stepKey, readText(formData, "subtitle", 300))
        : { ok: false, message: "That page no longer exists." },
    "page-saved",
  );
}

export async function removePageAction(_state: ActionState | null, formData: FormData): Promise<ActionState & { detail?: string }> {
  const stepKey = readKey(formData, "stepKey");
  return apply(
    formData,
    (spec) => (stepKey ? removePage(spec, stepKey) : { ok: false, message: "That page no longer exists." }),
    "page-removed",
  );
}

export async function addSectionAction(_state: ActionState | null, formData: FormData): Promise<ActionState & { detail?: string }> {
  const stepKey = readKey(formData, "stepKey");
  return apply(
    formData,
    (spec) =>
      stepKey
        ? addSection(spec, stepKey, readText(formData, "title"))
        : { ok: false, message: "That page no longer exists." },
    "section-added",
  );
}

export async function renameSectionAction(_state: ActionState | null, formData: FormData): Promise<ActionState & { detail?: string }> {
  const stepKey = readKey(formData, "stepKey");
  const sectionIndex = readIndex(formData, "sectionIndex");
  return apply(
    formData,
    (spec) =>
      stepKey && sectionIndex !== null
        ? renameSection(spec, stepKey, sectionIndex, readText(formData, "title"))
        : { ok: false, message: "That section no longer exists." },
    "section-saved",
  );
}

export async function removeSectionAction(_state: ActionState | null, formData: FormData): Promise<ActionState & { detail?: string }> {
  const stepKey = readKey(formData, "stepKey");
  const sectionIndex = readIndex(formData, "sectionIndex");
  return apply(
    formData,
    (spec) =>
      stepKey && sectionIndex !== null
        ? removeSection(spec, stepKey, sectionIndex)
        : { ok: false, message: "That section no longer exists." },
    "section-removed",
  );
}

export async function addFieldAction(_state: ActionState | null, formData: FormData): Promise<ActionState & { detail?: string }> {
  const stepKey = readKey(formData, "stepKey");
  const sectionIndex = readIndex(formData, "sectionIndex");
  const rawWordLimit = readText(formData, "wordLimit", 10);
  const wordLimit = /^[0-9]{1,5}$/.test(rawWordLimit) ? Number.parseInt(rawWordLimit, 10) : null;

  return apply(
    formData,
    (spec) =>
      stepKey && sectionIndex !== null
        ? addField(spec, stepKey, sectionIndex, {
            helpText: readText(formData, "helpText", 300),
            label: readText(formData, "label"),
            options: readOptions(formData),
            required: formData.get("required") !== null,
            type: readText(formData, "type", 40),
            wordLimit,
          })
        : { ok: false, message: "That section no longer exists." },
    "question-added",
  );
}

export async function editFieldAction(_state: ActionState | null, formData: FormData): Promise<ActionState & { detail?: string }> {
  const fieldKey = readKey(formData, "fieldKey");
  const rawWordLimit = readText(formData, "wordLimit", 10).trim();
  // Empty clears the limit; anything else must be a whole number, and a typo
  // becomes NaN so the operation refuses it instead of quietly dropping it.
  const wordLimit =
    rawWordLimit === "" ? null : /^[0-9]{1,5}$/.test(rawWordLimit) ? Number.parseInt(rawWordLimit, 10) : Number.NaN;

  return apply(
    formData,
    (spec) =>
      fieldKey
        ? editField(spec, fieldKey, {
            helpText: readText(formData, "helpText", 300),
            label: readText(formData, "label"),
            options: readOptions(formData),
            required: formData.get("required") !== null,
            wordLimit,
          })
        : { ok: false, message: "That question no longer exists." },
    "question-saved",
  );
}

export async function removeFieldAction(_state: ActionState | null, formData: FormData): Promise<ActionState & { detail?: string }> {
  const fieldKey = readKey(formData, "fieldKey");
  return apply(
    formData,
    (spec) => (fieldKey ? removeField(spec, fieldKey) : { ok: false, message: "That question no longer exists." }),
    "question-removed",
  );
}

export async function moveFieldAction(_state: ActionState | null, formData: FormData): Promise<ActionState & { detail?: string }> {
  const fieldKey = readKey(formData, "fieldKey");
  const direction = readText(formData, "direction", 8) === "up" ? "up" : "down";
  return apply(formData, (spec) =>
    fieldKey
      ? moveField(spec, fieldKey, direction)
      : { ok: false, message: "That question no longer exists." },
  );
}

// Drag-to-reorder for the questions in one section. Bound where the list is
// rendered, as the course page does:
//
//   reorderFieldsAction.bind(null, courseId, roundId, stepKey, sectionIndex, keys)
//
// `keys` is the section's question keys as the page drew them, and the list's ids
// are places among them (`fieldPlaces`). Returns whether it was saved; the
// SortableList puts the rows back when it was not. Admin only, through the
// admin's own client, and the round is read under the course in the URL. A stale
// page or a tampered post names keys the section does not hold, which
// `reorderFields` refuses, so nothing is written.
export async function reorderFieldsAction(
  courseId: number,
  roundId: number,
  stepKey: string,
  sectionIndex: number,
  keys: string[],
  ids: number[],
): Promise<boolean> {
  await requireRole("admin");

  const order = parseIdList(ids, maxFieldsPerStep);
  const isId = (value: number) => Number.isSafeInteger(value) && value > 0;
  if (
    order === null ||
    !isId(courseId) ||
    !isId(roundId) ||
    typeof stepKey !== "string" ||
    !Number.isSafeInteger(sectionIndex) ||
    sectionIndex < 0 ||
    !Array.isArray(keys) ||
    keys.length > maxFieldsPerStep
  ) {
    return false;
  }

  const places = fieldPlaces(keys);
  const named = order.map((id) => places[id - 1]);
  if (named.some((key) => typeof key !== "string")) return false;

  return (await saveSpec(courseId, roundId, (spec) => reorderFields(spec, stepKey, sectionIndex, named))) === null;
}

// The settings card: when the round opens and closes, and whether a mentor
// reads what students hand in. Columns that already exist; RLS
// (`ars_rounds_update_admin`) decides who may write them.
export async function updateRoundSettingsAction(_state: ActionState | null, formData: FormData): Promise<ActionState & { detail?: string }> {
  await requireRole("admin");

  const courseId = parseRoundId(readText(formData, "courseId", 20));
  const roundId = parseRoundId(readText(formData, "roundId", 20));
  if (courseId === null || roundId === null) return { error: "invalid-request" };

  const settings = validateRoundSettings({
    dueAt: formData.get("dueAt"),
    opensAt: formData.get("opensAt"),
    requiresReview: formData.get("requiresReview"),
  });
  if (!settings.ok) return { error: "refused", detail: settings.message };

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("ars_rounds")
    .update({
      due_at: settings.value.dueAt,
      opens_at: settings.value.opensAt,
      requires_review: settings.value.requiresReview,
    })
    .eq("id", roundId)
    .eq("course_id", courseId)
    .select("id");

  // Row count, not the absence of an error: RLS filters a disallowed update to
  // zero rows and PostgREST reports success.
  if (error || (data ?? []).length !== 1) return { error: "refused", detail: "That change could not be saved." };

  revalidatePath(builderPath(courseId, roundId));
  revalidatePath("/admin/ars/" + courseId);
  revalidatePath(`/admin/ars/${courseId}`);
  revalidatePath(`/student/ars/${roundId}`);
  return { notice: "settings-saved" };
}
