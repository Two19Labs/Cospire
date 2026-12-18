import "server-only";

import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { readImagePaths, signAttemptImagePaths } from "./attempt-view";

export interface QuestionKey {
  correctAnswer: unknown;
  solution: string | null;
  solutionImageUrls: string[];
}

interface KeyRow {
  correct_answer: unknown;
  question_id: number;
  solution: string | null;
  solution_images: unknown;
}

// The answer keys for a paper, through the student's own session. RLS returns
// them only once their attempt is submitted and no retake is open
// (`question_keys_select_student`), so an empty map before then is the
// database working, not a bug to route around. Solution pictures are signed
// with the server key only after that read has succeeded, the same way the
// attempt's question pictures are.
export async function getAttemptKeys(questionIds: number[]): Promise<Map<number, QuestionKey>> {
  if (questionIds.length === 0) return new Map();
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("question_keys")
    .select("question_id, correct_answer, solution, solution_images")
    .in("question_id", questionIds);
  if (error) throw new Error(`Unable to read answer keys: ${error.message}`);
  const rows = (data ?? []) as unknown as KeyRow[];
  const signed = await signAttemptImagePaths(rows.flatMap((row) => readImagePaths(row.solution_images)));
  return new Map(
    rows.map((row) => [
      row.question_id,
      {
        correctAnswer: row.correct_answer,
        solution: row.solution,
        solutionImageUrls: readImagePaths(row.solution_images).flatMap((path) => signed.get(path) ?? []),
      },
    ]),
  );
}
