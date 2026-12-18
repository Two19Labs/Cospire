import { notFound } from "next/navigation";

import { findImportRound } from "@/features/ars/queries/round-import";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { matchSection } from "../import-review";
import { parseBatchId } from "../import-state";
import { parsePageNumber } from "../list-params";
import { signQuestionImages } from "../queries/get-question";
import { getBuildMockOptions } from "../queries/build-mock-options";
import { paperQuestionIds } from "../queries/import-rows";
import { getImportBatch } from "../queries/list-imports";
import { listSections, listTopics } from "../queries/list-sections";
import { BuildMockPanel, MissingSections } from "./build-mock-panel";
import { ImportReviewScreen } from "./import-review-screen";
import { ImportSteps } from "./import-steps";

// Loads one import for review, plus the DI set passages in it that are already
// approved -- a sub-question is opened for approval only once its passage is a
// real question it can belong to.
export async function ImportReviewRoute({
  batchId: rawBatchId,
  buildError = null,
  mock = false,
  notice,
  orgId,
  page,
  roundRefused = false,
}: {
  batchId: string;
  // The build step's refusal, if the last attempt to build a mock failed.
  buildError?: string | null;
  // Opened from Mock tests: the build step starts open (D7).
  mock?: boolean;
  notice: string | null;
  orgId: number;
  page: string | undefined;
  // The import was started from an ARS round this admin could not edit (D8).
  roundRefused?: boolean;
}) {
  const batchId = parseBatchId(rawBatchId);
  if (!batchId) notFound();

  const [batch, sections, topics] = await Promise.all([getImportBatch(batchId), listSections(), listTopics()]);
  if (!batch) notFound();

  // The figures the Word upload attached, so the admin sees each one beside the
  // question rather than a path. Signed with the admin's own session, which is
  // what proves `question_images_select_author` rather than stepping round it.
  const imagePaths = [
    ...new Set(
      batch.rows.flatMap((row) =>
        row.status === "pending_review" ? [...(row.parsed?.images ?? []), ...(row.parsed?.solutionImages ?? [])] : [],
      ),
    ),
  ];
  const imageUrls = await signQuestionImages(imagePaths);

  const approvedSets = batch.rows.filter(
    (row) => row.status === "approved" && row.questionId !== null && row.parsed?.type === "di_stimulus",
  );

  const parentSets: Record<number, { body: string; id: number; sectionId: number }> = {};
  if (approvedSets.length > 0) {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("questions")
      .select("id, body, section_id")
      .in(
        "id",
        approvedSets.map((row) => row.questionId as number),
      );
    if (error) throw new Error(`Unable to read the approved DI sets: ${error.message}`);
    for (const row of approvedSets) {
      const question = (data ?? []).find((entry) => Number(entry.id) === row.questionId);
      if (question) {
        parentSets[row.position] = {
          body: String(question.body),
          id: Number(question.id),
          sectionId: Number(question.section_id),
        };
      }
    }
  }

  // The bank questions a pending row may be the same as, so the admin compares
  // the two texts before deciding. Read through the admin's own session.
  const candidateIds = [
    ...new Set(
      batch.rows.flatMap((row) => {
        const verdict = row.status === "pending_review" ? row.parsed?.duplicate : undefined;
        if (!verdict) return [];
        if (verdict.kind === "same") return [verdict.questionId];
        if (verdict.kind === "possible") return verdict.candidates.flatMap((candidate) => (candidate.source === "bank" ? [candidate.questionId] : []));
        return [];
      }),
    ),
  ];
  const bankTexts: Record<number, string> = {};
  if (candidateIds.length > 0) {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.from("questions").select("id, body").in("id", candidateIds);
    if (error) throw new Error(`Unable to read the matching questions: ${error.message}`);
    for (const question of data ?? []) bankTexts[Number(question.id)] = String(question.body);
  }

  // D14: section names the paper uses that the bank lacks, offered for creation.
  const missingSections = [
    ...new Set(
      batch.rows.flatMap((row) =>
        row.status === "pending_review" && row.parsed && row.parsed.parentPosition === null && row.parsed.sectionName.trim() !== "" && matchSection(row.parsed.sectionName, sections) === null
          ? [row.parsed.sectionName.trim().replace(/\s+/g, " ")]
          : [],
      ),
    ),
  ];
  // The minutes the paper states for each question's section, so the build
  // step offers the paper's own timing (owner, 2026-10-19).
  const minutesByQuestion = new Map<number, number>();
  for (const row of batch.rows) {
    const minutes = row.parsed?.sectionMinutes;
    if (row.status === "approved" && row.questionId !== null && typeof minutes === "number") minutesByQuestion.set(row.questionId, minutes);
  }
  const [buildOptions, linkedRound] = await Promise.all([
    getBuildMockOptions(paperQuestionIds(batch.rows), minutesByQuestion),
    findImportRound(batchId),
  ]);
  const pending = batch.rows.filter((row) => row.status === "pending_review").length;
  const defaultMarks = batch.rows.find((row) => row.parsed && row.parsed.type !== "di_stimulus" && row.parsed.marks)?.parsed?.marks ?? "";
  // Every approve, reject and fix redirects back here without `?mock=1`, so the
  // build step cannot rely on the URL alone: once the review is finished it
  // opens by itself, at the top, and the finished review folds away beneath it.
  const reviewDone = pending === 0 && buildOptions.sections.some((section) => section.questionCount > 0);

  const build = (
    <BuildMockPanel
      batchId={batchId}
      defaultMarks={defaultMarks}
      error={buildError}
      linkedRound={linkedRound}
      open={mock || linkedRound !== null || reviewDone}
      options={buildOptions}
      pending={pending}
      roundRefused={roundRefused}
      title={batch.sourceRef ?? ""}
    />
  );

  return (
    <>
      <ImportSteps current={3} />
      {reviewDone ? build : null}
      <MissingSections batchId={batchId} mock={mock} names={missingSections} />
      <ImportReviewScreen
        bankTexts={bankTexts}
        batch={batch}
        batchId={batchId}
        expanded={page !== undefined || (notice !== null && !reviewDone)}
        imageUrls={imageUrls}
        notice={notice}
        orgId={orgId}
        page={parsePageNumber(page)}
        parentSets={parentSets}
        sections={sections}
        topics={topics}
      />
      {reviewDone ? null : build}
    </>
  );
}
