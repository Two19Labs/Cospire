"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";

import { markRoundForImport } from "@/features/ars/queries/round-import";
import { requireRole } from "@/features/auth/guards";
import { appendCurriculumItem, moduleInOrg } from "@/features/curriculum/append-item";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { attachByAnchor } from "../anchor-match";
import { readFigureAnchors } from "../anchor-input";
import { attachFigures, matchSection, placeUnlabelledFigures, reviewProblems } from "../import-review";
import { parseImportedQuestions } from "../import-spec";
import { parseBatchId } from "../import-state";
import { readQuestionsWithGemini } from "../gemini";
import { adminMocksV2Enabled } from "../mock-import-v2-flag";
import { type ModelFigure } from "../model-call";
import { readQuestionsWithOpenAiCompatible } from "../openai-compatible";
import type { PaperBatch, PaperSettings } from "../paper-import";
import { findDuplicates } from "../queries/find-duplicates";
import { readBatchRows } from "../queries/import-rows";
import { listSections } from "../queries/list-sections";
import { buildMockFromBatch, buildTopicTestFromBatch, approvePaperRows, type PaperApproval, type PaperApprovalInput } from "../queries/paper-approve";
import { signQuestionImages } from "../queries/get-question";
import { loadPaperBatch } from "../queries/paper-batch";
import { isQuestionImagePath, questionImagesBucket } from "../storage";

// Importing a paper (M2). One popup runs the whole job, so every step here
// answers in place and none redirects.
//
// Admin-only throughout, matching the policies on `question_imports`: Annexure A
// puts an admin's review between an import and the live bank.
//
// Staging re-parses the pasted text on the server rather than trusting what the
// browser read, because a Server Action is a public endpoint. The staged rows
// are then the admin's way back: they outlive a refresh, and what the admin
// corrected travels again, once, when the import is approved.

function readPaste(formData: FormData): string {
  const raw = formData.get("pasted");
  // Bounded before parsing. Two hundred questions with solutions fit well
  // inside this; a megabyte of text is not a question paper.
  return typeof raw === "string" ? raw.slice(0, 500_000) : "";
}

// The images the Word step put in the bucket, as "3:org/1/questions/<uuid>.png".
//
// A Server Action is a public endpoint, so none of it is trusted: a number
// outside the range is dropped, and a path is kept only if it is one this
// organisation could legally hold. It cannot prove the object exists -- only that
// the path is well formed and in the caller's own organisation. The Storage
// policies are what stop a path being readable.
const maxFigureNumber = 300;

function readFigurePaths(formData: FormData, orgId: number): Record<number, string> {
  const paths: Record<number, string> = {};
  for (const value of formData.getAll("figures")) {
    if (typeof value !== "string") continue;
    const match = value.match(/^([0-9]{1,3}):(.+)$/);
    if (!match) continue;
    const n = Number(match[1]);
    if (!Number.isInteger(n) || n < 1 || n > maxFigureNumber) continue;
    if (!isQuestionImagePath(match[2], orgId)) continue;
    paths[n] = match[2];
  }
  return paths;
}

function readDocumentName(formData: FormData): string {
  const raw = formData.get("documentName");
  return typeof raw === "string" ? raw.trim().replace(/\s+/g, " ").slice(0, 200) : "";
}

// The platform reads the paper itself. The seam for the model path: whatever
// fills `json` here is staged exactly like a pasted answer, so reading in parts,
// a check pass and page pictures (M6) change this function and nothing after it.
//
// What the browser sends is small -- the extracted text and the figure *paths*,
// never the pictures. The bytes are already in Storage, so the server fetches
// them from there under the admin's own session.
const imageTypeByExtension: Record<string, string> = {
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

export type ReadPaperResult = { error: string; ok: false } | { ok: true; pasted: string };

export async function readPaperWithModelAction(formData: FormData): Promise<ReadPaperResult> {
  const admin = await requireRole("admin");

  const raw = formData.get("documentText");
  const text = typeof raw === "string" ? raw.slice(0, 500_000) : "";
  if (text.trim() === "") return { error: "There is no document text to send. Open a Word file or PDF first.", ok: false };

  const figurePaths = readFigurePaths(formData, admin.orgId);
  const supabase = await createServerSupabaseClient();
  const figures: ModelFigure[] = [];
  for (const [n, path] of Object.entries(figurePaths).sort((a, b) => Number(a[0]) - Number(b[0]))) {
    const { data, error } = await supabase.storage.from(questionImagesBucket).download(path);
    if (error || !data) continue;
    const mimeType = imageTypeByExtension[path.split(".").pop() ?? ""];
    if (!mimeType) continue;
    figures.push({ base64: Buffer.from(await data.arrayBuffer()).toString("base64"), mimeType, n: Number(n) });
  }

  // The only place a model key is read. This file is "use server", so it cannot
  // reach a client bundle and no key can travel with it. MODEL_BASE_URL switches
  // to any provider speaking the OpenAI chat-completions shape.
  const { json, problems } = process.env.MODEL_BASE_URL
    ? await readQuestionsWithOpenAiCompatible({
        apiKey: process.env.MODEL_API_KEY,
        baseUrl: process.env.MODEL_BASE_URL,
        figures,
        label: process.env.MODEL_LABEL || undefined,
        model: process.env.MODEL_NAME || undefined,
        text,
      })
    : await readQuestionsWithGemini({
        apiKey: process.env.GEMINI_API_KEY,
        figures,
        model: process.env.GEMINI_MODEL || undefined,
        text,
      });
  return json ? { ok: true, pasted: json } : { error: problems.join(" ") || "The paper could not be read.", ok: false };
}

export type StagePaperResult = { batch: PaperBatch; ok: true } | { error: string; ok: false };

// Stages a read paper: every question becomes a `pending_review` row, compared
// with the bank once and the verdict kept with it. One statement, so a paper is
// staged whole or not at all.
export async function stagePaperAction(formData: FormData): Promise<StagePaperResult> {
  const admin = await requireRole("admin");
  const pasted = readPaste(formData);
  const documentName = readDocumentName(formData);

  const outcome = parseImportedQuestions(pasted);
  if (outcome.problems.length > 0 || outcome.items.length === 0) {
    return { error: outcome.problems.join(" ") || "There is nothing to import.", ok: false };
  }

  const sections = await listSections();
  const figurePaths = readFigurePaths(formData, admin.orgId);
  const batchId = randomUUID();

  // Pictures the answer left unlabelled: first by where they sit on the page
  // against the paper's own numbers (the stronger evidence), then by the
  // paper's text for whatever is left. Only pictures that were stored count.
  const paperText = formData.get("documentText");
  attachByAnchor(outcome.items, readFigureAnchors(formData.get("figureAnchors")).filter((anchor) => figurePaths[anchor.n]));
  placeUnlabelledFigures(outcome.items, typeof paperText === "string" ? paperText.slice(0, 500_000) : "", Object.keys(figurePaths).map(Number));

  const rows = outcome.items.map((item) => {
    const parsed = item.parsed ? attachFigures(item.parsed, figurePaths) : null;
    const problems = parsed && item.problems.length === 0 ? reviewProblems(parsed, matchSection(parsed.sectionName, sections), admin.orgId) : item.problems;
    return {
      batch_id: batchId,
      org_id: admin.orgId,
      parsed,
      position: item.position,
      problems,
      raw: item.raw,
      source_ref: documentName || outcome.documentName || null,
      source_type: "paste",
    };
  });

  let verdicts: Awaited<ReturnType<typeof findDuplicates>>;
  try {
    verdicts = await findDuplicates(rows);
  } catch {
    return { error: "The questions could not be compared with the bank. Nothing was saved; try again.", ok: false };
  }
  for (const row of rows) {
    const verdict = verdicts.get(row.position);
    if (row.parsed && verdict) row.parsed = { ...row.parsed, duplicate: verdict };
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.from("question_imports").insert(rows).select("id");
  if (error || !data || data.length !== rows.length) return { error: "The questions could not be saved. Nothing was staged.", ok: false };

  // Started from an ARS aptitude round (D8): mark the round so the mock built at
  // the end links itself. The write goes through the admin's own session.
  const roundRaw = formData.get("roundId");
  if (typeof roundRaw === "string" && /^[1-9][0-9]{0,15}$/.test(roundRaw)) await markRoundForImport(Number(roundRaw), batchId);

  const batch = await loadPaperBatch(batchId);
  if (!batch) return { error: "The staged questions could not be read back. Reopen the import.", ok: false };
  // Pictures no question holds yet are placed on the Fix step, which has to show
  // them: sign every picture of the paper, not only the attached ones.
  return { batch: { ...batch, imageUrls: { ...(await signQuestionImages(Object.values(figurePaths))), ...batch.imageUrls } }, ok: true };
}

export type ApprovePaperResult = ({ ok: true } & PaperApproval) | { error: string; ok: false };

function outcome(result: PaperApproval): ApprovePaperResult {
  return result.problems.length > 0 ? { error: result.problems.join(" "), ok: false } : { ok: true, ...result };
}

// Approves a paper into the question bank.
export async function approvePaperAction(input: PaperApprovalInput): Promise<ApprovePaperResult> {
  const admin = await requireRole("admin");
  const result = await approvePaperRows(admin, input);
  revalidatePath("/admin/questions");
  return outcome(result);
}

export type ApproveMockPaperResult = ({ mockId: number; ok: true } & PaperApproval) | { error: string; ok: false };

// Approves a paper and builds its mock as a draft no student can see.
export async function approveMockPaperAction(input: PaperApprovalInput, settings: PaperSettings, v2 = false): Promise<ApproveMockPaperResult> {
  const admin = await requireRole("admin");
  const idempotent = v2 && adminMocksV2Enabled();
  if (idempotent) {
    const batchId = parseBatchId(input.batchId);
    if (!batchId || !Array.isArray(input.items)) return { error: "That import could not be found.", ok: false };
    const rows = await readBatchRows(await createServerSupabaseClient(), batchId);
    const omitted = new Set(input.items.filter((item) => item.skipped).map((item) => item.position));
    const hasQuestion = rows.some((row) =>
      row.parsed && row.parsed.type !== "di_stimulus" &&
      (row.status === "approved" || (row.status === "pending_review" && !omitted.has(row.position))),
    );
    if (!hasQuestion) return { error: "Restore at least one question before saving.", ok: false };
  }
  const approval = await approvePaperRows(admin, input);
  revalidatePath("/admin/questions");
  if (approval.problems.length > 0) return { error: approval.problems.join(" "), ok: false };
  const built = await buildMockFromBatch(input.batchId, settings, idempotent);
  if ("error" in built) return { error: built.error, ok: false };
  revalidatePath("/admin/mocks");
  revalidatePath("/student/ars");
  return { ...approval, mockId: built.mockId, ok: true };
}

export type ApproveTopicPaperResult = ({ mockId: number; ok: true } & PaperApproval) | { error: string; ok: false };

// Approves a paper, builds its topic test (published, one untimed section, not
// proctored) and appends it to the module the drawer was opened from.
export async function approveTopicPaperAction(input: PaperApprovalInput, settings: PaperSettings, moduleId: number): Promise<ApproveTopicPaperResult> {
  const admin = await requireRole("admin");
  if (!Number.isSafeInteger(moduleId) || moduleId <= 0 || !(await moduleInOrg(moduleId, admin.orgId))) {
    return { error: "That module was not found. Reopen this import from the module.", ok: false };
  }
  const approval = await approvePaperRows(admin, input);
  revalidatePath("/admin/questions");
  if (approval.problems.length > 0) return { error: approval.problems.join(" "), ok: false };
  const built = await buildTopicTestFromBatch(input.batchId, settings);
  if ("error" in built) return { error: built.error, ok: false };
  const appended = await appendCurriculumItem(admin, { moduleId }, { refId: built.mockId, type: "test" });
  if (!appended) {
    // buildTopicTestFromBatch always creates a fresh row (no twin lookup), so
    // this cleanup can only ever remove the test this call just built.
    const supabase = await createServerSupabaseClient();
    await supabase.from("mocks").delete().eq("id", built.mockId);
    return { error: "The topic test was built, but could not be added to this module. Nothing was added to the module.", ok: false };
  }
  revalidatePath(`/admin/modules/${moduleId}`);
  revalidatePath("/admin/mocks");
  return { ...approval, mockId: built.mockId, ok: true };
}

// Clears what an import still holds undecided, from the popup's Start again.
// Approved rows stay, as the record of where each imported question came from.
export async function discardPaperAction(batchId: string): Promise<{ ok: boolean }> {
  await requireRole("admin");
  if (!/^[0-9a-f-]{36}$/i.test(batchId)) return { ok: false };
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("question_imports").delete().eq("batch_id", batchId).in("status", ["pending_review", "rejected"]);
  return { ok: !error };
}

// V2 Finish: a mock already named like this one, other than the one this
// import saved, so importing the same paper twice is a choice, not an accident.
export async function findMockByTitleAction(title: unknown, batchId: unknown): Promise<{ id: number; title: string } | null> {
  const admin = await requireRole("admin");
  if (typeof title !== "string" || !title.trim()) return null;
  const supabase = await createServerSupabaseClient();
  let query = supabase.from("mocks").select("id, title").eq("org_id", admin.orgId).eq("is_topic_test", false).ilike("title", title.trim().slice(0, 160).replace(/[%_\\]/g, "\\$&")).limit(1);
  const batch = parseBatchId(typeof batchId === "string" ? batchId : "");
  if (batch) query = query.or(`import_batch_id.is.null,import_batch_id.neq.${batch}`);
  const { data } = await query;
  return data?.[0] ? { id: Number(data[0].id), title: String(data[0].title) } : null;
}
