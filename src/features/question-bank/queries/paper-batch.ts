import "server-only";

import { findImportRound } from "@/features/ars/queries/round-import";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { labelPaperItems } from "../import-spec";
import type { PaperBatch } from "../paper-import";
import { signQuestionImages } from "./get-question";
import { getImportBatch } from "./list-imports";
import { listBankTopics, listSections, listTopics } from "./list-sections";

// One staged import as the popup needs it, whether it was staged a moment ago
// or the admin is coming back to it after a refresh. Read through the admin's
// own session, so RLS limits it to their organisation.
export async function loadPaperBatch(batchId: string): Promise<PaperBatch | null> {
  const [batch, sections, topics, bankTopics, round] = await Promise.all([
    getImportBatch(batchId),
    listSections(),
    listTopics(),
    listBankTopics(),
    findImportRound(batchId),
  ]);
  if (!batch) return null;

  const pending = batch.rows.filter((row) => row.status === "pending_review");
  const imagePaths = [...new Set(pending.flatMap((row) => [...(row.parsed?.images ?? []), ...(row.parsed?.solutionImages ?? [])]))];
  const candidateIds = [
    ...new Set(
      pending.flatMap((row) => {
        const verdict = row.parsed?.duplicate;
        if (verdict?.kind === "same") return [verdict.questionId];
        if (verdict?.kind === "possible") return verdict.candidates.flatMap((entry) => (entry.source === "bank" ? [entry.questionId] : []));
        return [];
      }),
    ),
  ];

  const supabase = await createServerSupabaseClient();
  const [imageUrls, texts, source] = await Promise.all([
    signQuestionImages(imagePaths),
    candidateIds.length > 0 ? supabase.from("questions").select("id, body, options").in("id", candidateIds) : Promise.resolve({ data: [], error: null }),
    supabase.from("question_import_sources").select("document_text").eq("batch_id", batchId).maybeSingle(),
  ]);
  if (texts.error) throw new Error(`Unable to read the matching questions: ${texts.error.message}`);

  const labels = labelPaperItems(batch.rows);
  return {
    bankOptions: Object.fromEntries(
      (texts.data ?? []).map((row) => [
        Number(row.id),
        (Array.isArray(row.options) ? row.options : []).map((option) =>
          option && typeof option === "object" && "text" in option ? String(option.text) : String(option ?? ""),
        ),
      ]),
    ),
    bankTexts: Object.fromEntries((texts.data ?? []).map((row) => [Number(row.id), String(row.body)])),
    bankTopics,
    batchId,
    documentName: batch.sourceRef ?? "",
    imageUrls,
    items: batch.rows.map((row, index) => ({
      id: row.id,
      label: labels[index],
      parsed: row.parsed,
      position: row.position,
      questionId: row.questionId,
      status: row.status,
    })),
    newSections: [],
    roundName: round?.name ?? null,
    sections: sections.map(({ id, name }) => ({ id, name })),
    sourceText: source.data?.document_text ?? undefined,
    topics,
  };
}
