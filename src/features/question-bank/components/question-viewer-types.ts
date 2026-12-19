import type { QuestionType } from "../question-input";

// One question as the admin viewer needs it, in the paper's own order. The
// `body`, `imageUrls`, `options`, `type` and `passage` fields are exactly what
// `QuestionDisplay` draws as a student; the rest is the admin's own.

export type ViewerStatus = "ok" | "needs-answer" | "figure-missing";

export interface ViewerQuestion {
  // The admin's answer, as text ("A", "31.64", or "Not set").
  answer: string;
  body: string;
  id: number;
  imageUrls: string[];
  // The paper's own number, counting from 1 inside its section.
  number: number;
  options: { id: string; text: string }[];
  passage?: { body: string; imageUrls: string[] } | null;
  solution: string;
  solutionImageUrls: string[];
  status: ViewerStatus;
  type: QuestionType;
}

export interface ViewerSection {
  title: string;
  questions: ViewerQuestion[];
}

// Spoken by a screen reader on each square, and used to colour it.
export const statusLabel: Record<ViewerStatus, string> = {
  ok: "Answer set",
  "needs-answer": "Needs an answer",
  "figure-missing": "Figure missing",
};

// The question before and after `id` in `questions`, for the arrow keys and the
// Previous/Next buttons. Clamped at the ends, never wrapping, and both null
// when `id` is not one of `questions`.
export function neighbours(
  questions: ViewerQuestion[],
  id: number,
): { previous: ViewerQuestion | null; next: ViewerQuestion | null } {
  const index = questions.findIndex((question) => question.id === id);
  if (index === -1) return { previous: null, next: null };
  return {
    previous: index > 0 ? questions[index - 1] : null,
    next: index + 1 < questions.length ? questions[index + 1] : null,
  };
}

export function viewerAnswer(
  type: QuestionType,
  fields: { accepted: string; correctOptions: number[] },
  options: Array<{ id: string }>,
): string {
  if (type === "numerical") return fields.accepted.trim();
  if (type === "essay") return "Manually marked";
  if (type === "di_stimulus") return "";
  return fields.correctOptions.map((index) => options[index]?.id).filter(Boolean).join(", ");
}
