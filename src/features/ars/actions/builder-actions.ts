"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { parseIdList } from "@/features/curriculum/curriculum";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";
import { withPanel } from "@/shared/ui";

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

// The drawer an edit was made in. A refused edit opens it again with the
// sentence inside; a successful one lands on the bare builder and toasts.
interface Landing {
  notice?: BuilderNotice;
  panel?: { extra?: Record<string, string | number>; name: string };
}

function builderPath(courseId: number, roundId: number): string {
  return `/admin/ars/${courseId}/rounds/${roundId}`;
}

function savedHref(courseId: number, roundId: number, notice?: BuilderNotice): string {
  const base = builderPath(courseId, roundId);
  return notice ? `${base}?notice=${notice}` : base;
}

function refusedHref(courseId: number, roundId: number, message: string, panel?: Landing["panel"]): string {
  const base = builderPath(courseId, roundId);
  const error = message.slice(0, 120);
  return panel ? withPanel(base, panel.name, { ...panel.extra, error }) : `${base}?error=${encodeURIComponent(error)}`;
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
  landing: Landing = {},
): Promise<never> {
  await requireRole("admin");

  const courseId = parseRoundId(readText(formData, "courseId", 20));
  const roundId = parseRoundId(readText(formData, "roundId", 20));
  if (courseId === null || roundId === null) redirect("/admin/courses");

  const refused = await saveSpec(courseId, roundId, operate);
  if (refused !== null) redirect(refusedHref(courseId, roundId, refused, landing.panel));
  redirect(savedHref(courseId, roundId, landing.notice));
}

// The drawer that holds a page's settings, opened for that page.
function pageSettings(stepKey: string | null): Landing["panel"] {
  return { extra: stepKey ? { step: stepKey } : {}, name: "page-settings" };
}

export async function addPageAction(formData: FormData): Promise<void> {
  await apply(formData, (spec) => addPage(spec, readText(formData, "title")), {
    notice: "page-added",
    panel: { name: "add-page" },
  });
}

export async function renamePageAction(formData: FormData): Promise<void> {
  const stepKey = readKey(formData, "stepKey");
  await apply(
    formData,
    (spec) =>
      stepKey
        ? renamePage(spec, stepKey, readText(formData, "title"))
        : { ok: false, message: "That page no longer exists." },
    { notice: "page-saved", panel: pageSettings(stepKey) },
  );
}

export async function setPageSubtitleAction(formData: FormData): Promise<void> {
  const stepKey = readKey(formData, "stepKey");
  await apply(
    formData,
    (spec) =>
      stepKey
        ? setPageSubtitle(spec, stepKey, readText(formData, "subtitle", 300))
        : { ok: false, message: "That page no longer exists." },
    { notice: "page-saved", panel: pageSettings(stepKey) },
  );
}

export async function removePageAction(formData: FormData): Promise<void> {
  const stepKey = readKey(formData, "stepKey");
  await apply(
    formData,
    (spec) => (stepKey ? removePage(spec, stepKey) : { ok: false, message: "That page no longer exists." }),
    { notice: "page-removed", panel: pageSettings(stepKey) },
  );
}

export async function addSectionAction(formData: FormData): Promise<void> {
  const stepKey = readKey(formData, "stepKey");
  await apply(
    formData,
    (spec) =>
      stepKey
        ? addSection(spec, stepKey, readText(formData, "title"))
        : { ok: false, message: "That page no longer exists." },
    { notice: "section-added", panel: pageSettings(stepKey) },
  );
}

export async function renameSectionAction(formData: FormData): Promise<void> {
  const stepKey = readKey(formData, "stepKey");
  const sectionIndex = readIndex(formData, "sectionIndex");
  await apply(
    formData,
    (spec) =>
      stepKey && sectionIndex !== null
        ? renameSection(spec, stepKey, sectionIndex, readText(formData, "title"))
        : { ok: false, message: "That section no longer exists." },
    { notice: "section-saved", panel: pageSettings(stepKey) },
  );
}

export async function removeSectionAction(formData: FormData): Promise<void> {
  const stepKey = readKey(formData, "stepKey");
  const sectionIndex = readIndex(formData, "sectionIndex");
  await apply(
    formData,
    (spec) =>
      stepKey && sectionIndex !== null
        ? removeSection(spec, stepKey, sectionIndex)
        : { ok: false, message: "That section no longer exists." },
    { notice: "section-removed", panel: pageSettings(stepKey) },
  );
}

export async function addFieldAction(formData: FormData): Promise<void> {
  const stepKey = readKey(formData, "stepKey");
  const sectionIndex = readIndex(formData, "sectionIndex");
  const rawWordLimit = readText(formData, "wordLimit", 10);
  const wordLimit = /^[0-9]{1,5}$/.test(rawWordLimit) ? Number.parseInt(rawWordLimit, 10) : null;

  await apply(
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
    {
      notice: "question-added",
      panel: {
        extra: stepKey && sectionIndex !== null ? { section: sectionIndex, step: stepKey } : {},
        name: "add-question",
      },
    },
  );
}

export async function editFieldAction(formData: FormData): Promise<void> {
  const fieldKey = readKey(formData, "fieldKey");
  const rawWordLimit = readText(formData, "wordLimit", 10).trim();
  // Empty clears the limit; anything else must be a whole number, and a typo
  // becomes NaN so the operation refuses it instead of quietly dropping it.
  const wordLimit =
    rawWordLimit === "" ? null : /^[0-9]{1,5}$/.test(rawWordLimit) ? Number.parseInt(rawWordLimit, 10) : Number.NaN;

  await apply(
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
    { notice: "question-saved", panel: { extra: fieldKey ? { field: fieldKey } : {}, name: "edit-question" } },
  );
}

export async function removeFieldAction(formData: FormData): Promise<void> {
  const fieldKey = readKey(formData, "fieldKey");
  await apply(
    formData,
    (spec) => (fieldKey ? removeField(spec, fieldKey) : { ok: false, message: "That question no longer exists." }),
    { notice: "question-removed" },
  );
}

export async function moveFieldAction(formData: FormData): Promise<void> {
  const fieldKey = readKey(formData, "fieldKey");
  const direction = readText(formData, "direction", 8) === "up" ? "up" : "down";
  await apply(formData, (spec) =>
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
export async function updateRoundSettingsAction(formData: FormData): Promise<void> {
  await requireRole("admin");

  const courseId = parseRoundId(readText(formData, "courseId", 20));
  const roundId = parseRoundId(readText(formData, "roundId", 20));
  if (courseId === null || roundId === null) redirect("/admin/courses");

  const settings = validateRoundSettings({
    dueAt: formData.get("dueAt"),
    opensAt: formData.get("opensAt"),
    requiresReview: formData.get("requiresReview"),
  });
  if (!settings.ok) redirect(refusedHref(courseId, roundId, settings.message));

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
  if (error || (data ?? []).length !== 1) redirect(refusedHref(courseId, roundId, "That change could not be saved."));

  revalidatePath(builderPath(courseId, roundId));
  revalidatePath(`/admin/ars/${courseId}`);
  revalidatePath(`/student/ars/${roundId}`);
  redirect(savedHref(courseId, roundId, "settings-saved"));
}
