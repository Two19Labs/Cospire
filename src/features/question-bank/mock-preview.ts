import type { SittingProps } from "@/features/test-engine/components/exam-sitting";
import { sectionName } from "@/features/test-engine/paper";
import { effectiveMarks } from "@/features/test-engine/scoring";

import type { QuestionType } from "./question-input";

export interface PreviewRow {
  body: string;
  id: number;
  imageUrls: string[];
  marks: number;
  options: { id: string; text: string }[];
  parentId: number | null;
  type: QuestionType;
  wordLimit?: number | null;
}

// A saved mock laid out as the exam screen takes it. Every section is open, so
// the admin can move about a paper a student would sit one section at a time.
export function previewPaper(
  sections: Array<{ durationMinutes: number | null; id: number; marks: number | null; paperIds: number[]; title: string }>,
  rows: PreviewRow[],
): Pick<SittingProps, "passages" | "questions" | "sections"> {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const passages: SittingProps["passages"] = {};
  const questions: SittingProps["questions"] = [];
  for (const section of sections) {
    for (const id of section.paperIds) {
      const row = byId.get(id);
      if (!row || row.type === "di_stimulus") continue;
      const parent = row.parentId === null ? undefined : byId.get(row.parentId);
      if (parent) passages[parent.id] = { body: parent.body, imageUrls: parent.imageUrls };
      questions.push({
        body: row.body,
        id,
        imageUrls: row.imageUrls,
        marks: effectiveMarks(row, section.marks),
        number: questions.length + 1,
        options: row.options,
        passageId: parent?.id ?? null,
        sectionId: section.id,
        wordLimit: row.wordLimit ?? null,
        type: row.type,
      });
    }
  }
  return {
    passages,
    questions,
    sections: sections.map((section) => ({
      id: section.id,
      state: "open",
      sub: section.durationMinutes ? `${section.durationMinutes} min` : "",
      title: sectionName(section.title),
    })),
  };
}
