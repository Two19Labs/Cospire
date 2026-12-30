import "server-only";

import { requireRole } from "@/features/auth/guards";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { viewerAnswer, type ViewerQuestion, type ViewerSection } from "../components/question-viewer-types";
import { previewPaper } from "../mock-preview";
import { storedToFormValues } from "../question-form";
import type { QuestionType } from "../question-input";
import { signQuestionImages } from "./get-question";
import type { MockEditorValue } from "./mock-builder";

async function readPaperRows(ids: number[]) {
  const supabase = await createServerSupabaseClient();
  const batches = await Promise.all(Array.from({ length: Math.ceil(ids.length / 100) }, async (_, index) => {
    const batch = ids.slice(index * 100, (index + 1) * 100);
    const [questions, keys] = await Promise.all([
      supabase.from("questions").select("id,parent_id,type,body,options,images,section_id,topic,difficulty,marks,word_limit").in("id", batch),
      supabase.from("question_keys").select("question_id,correct_answer,solution,solution_images").in("question_id", batch),
    ]);
    if (questions.error) throw questions.error;
    if (keys.error) throw keys.error;
    return { questions: questions.data, keys: keys.data };
  }));
  const keys = new Map(batches.flatMap((batch) => batch.keys.map((key) => [key.question_id, key] as const)));
  return batches.flatMap((batch) => batch.questions).map((row) => {
    const key = keys.get(row.id);
    const values = storedToFormValues({
      body: row.body, correctAnswer: key?.correct_answer ?? null, difficulty: row.difficulty,
      images: row.images, marks: Number(row.marks), options: row.options, sectionId: row.section_id,
      solution: key?.solution ?? null, solutionImages: key?.solution_images ?? null, topic: row.topic,
    });
    const options = values.options.map((text, index) => ({ id: String.fromCharCode(65 + index), text }));
    return { ...row, options, values };
  });
}

export async function countMockUnanswered(value: MockEditorValue): Promise<number> {
  await requireRole("admin");
  const ids = value.sections.flatMap((section) => section.paperIds);
  if (ids.length === 0) return 0;
  const rows = await readPaperRows(ids);
  return rows.filter((row) => row.type !== "di_stimulus" && !viewerAnswer(row.type, row.values, row.options)).length;
}

export async function listMockViewerSections(value: MockEditorValue): Promise<ViewerSection[]> {
  await requireRole("admin");
  const ids = value.sections.flatMap((section) => section.paperIds);
  const rows = await readPaperRows(ids);
  const byId = new Map(rows.map((row) => [row.id, row]));
  const urls = await signQuestionImages([...new Set(rows.flatMap((row) => [...row.values.images, ...row.values.solutionImages]))]);
  const signed = (paths: string[]) => paths.flatMap((path) => urls[path] ? [urls[path]] : []);

  return value.sections.map((section) => {
    const questions: ViewerQuestion[] = [];
    for (const id of section.paperIds) {
      const row = byId.get(id);
      if (!row || row.type === "di_stimulus") continue;
      const fields = row.values;
      const parent = row.parent_id === null ? undefined : byId.get(row.parent_id);
      const answer = viewerAnswer(row.type, fields, row.options);
      const missingFigure = [...fields.images, ...fields.solutionImages, ...parent?.values.images ?? []].some((path) => !urls[path]);
      questions.push({
        answer,
        body: row.body,
        id,
        imageUrls: signed(fields.images),
        number: questions.length + 1,
        options: row.options,
        passage: parent ? { body: parent.body, imageUrls: signed(parent.values.images) } : null,
        solution: fields.solution,
        solutionImageUrls: signed(fields.solutionImages),
        status: missingFigure ? "figure-missing" : answer ? "ok" : "needs-answer",
        type: row.type,
      });
    }
    return { title: section.title, questions };
  });
}

// The paper as the exam screen takes it, for the admin's preview. No keys.
export async function getMockPreviewPaper(value: MockEditorValue) {
  await requireRole("admin");
  const rows = await readPaperRows(value.sections.flatMap((section) => section.paperIds));
  const urls = await signQuestionImages([...new Set(rows.flatMap((row) => row.values.images))]);
  return previewPaper(value.sections, rows.map((row) => ({
    body: row.body,
    id: row.id,
    imageUrls: row.values.images.flatMap((path) => urls[path] ? [urls[path]] : []),
    marks: Number(row.marks),
    options: row.options,
    parentId: row.parent_id,
    type: row.type as QuestionType,
    wordLimit: row.word_limit,
  })));
}

export async function mockQuestionNeedsRescoreWarning(questionId: number): Promise<boolean> {
  await requireRole("admin");
  const supabase = await createServerSupabaseClient();
  const placements = await supabase.from("mock_questions").select("mock_id").eq("question_id", questionId);
  if (placements.error) throw placements.error;
  if (!placements.data.length) return false;
  const { data, error } = await supabase.from("mocks").select("attempts(count)")
    .in("id", placements.data.map((row) => row.mock_id)).eq("status", "published");
  if (error) throw error;
  return data.some((row) => (row.attempts[0]?.count ?? 0) > 0);
}
