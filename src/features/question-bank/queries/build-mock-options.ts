import "server-only";

import { createServerSupabaseClient } from "@/shared/db/supabase/server";

// What the "build a mock from this paper" panel offers (D7, D13): the paper's
// sections in the order its questions first use them, the programmes and ARS
// processes whose students can be granted it in one go, and the students to pick
// from. Read through the admin's own session, so RLS keeps it to their
// organisation. Clause 3.1 caps the platform at 100 users, so the student list
// is bounded rather than paginated.

export interface PaperSection {
  id: number;
  // The time limit the paper states for it, when it states one.
  minutes: number | null;
  name: string;
  // Answerable questions: a DI set counts its sub-questions (walkthrough 5a).
  questionCount: number;
  setCount: number;
}

export interface BuildMockOptions {
  courses: Array<{ id: number; kind: string; title: string }>;
  sections: PaperSection[];
  students: Array<{ email: string; id: string; name: string }>;
}

const studentLimit = 500;

export async function getBuildMockOptions(questionIds: number[], minutesByQuestion: Map<number, number> = new Map()): Promise<BuildMockOptions> {
  const supabase = await createServerSupabaseClient();

  const [questionResult, courseResult, studentResult] = await Promise.all([
    questionIds.length > 0
      ? supabase.from("questions").select("id, type, section_id, question_sections(name)").in("id", questionIds)
      : Promise.resolve({ data: [], error: null }),
    supabase.from("courses").select("id, title, kind").order("title"),
    supabase.from("profiles").select("id, name, email").eq("role", "student").eq("status", "active").order("name").limit(studentLimit),
  ]);
  if (questionResult.error) throw new Error(`Unable to read the paper's questions: ${questionResult.error.message}`);
  if (courseResult.error) throw new Error(`Unable to read programmes: ${courseResult.error.message}`);
  if (studentResult.error) throw new Error(`Unable to read students: ${studentResult.error.message}`);

  const childCounts = new Map<number, number>();
  if (questionIds.length > 0) {
    const { data: children, error: childError } = await supabase
      .from("questions")
      .select("parent_id")
      .in("parent_id", questionIds)
      .is("archived_at", null);
    if (childError) throw new Error(`Unable to read the paper's DI sets: ${childError.message}`);
    for (const child of children ?? []) {
      const parent = Number(child.parent_id);
      childCounts.set(parent, (childCounts.get(parent) ?? 0) + 1);
    }
  }

  const byId = new Map((questionResult.data ?? []).map((row) => [Number(row.id), row]));
  const sections: PaperSection[] = [];
  for (const id of questionIds) {
    const row = byId.get(id);
    if (!row) continue;
    const embedded = Array.isArray(row.question_sections) ? row.question_sections[0] : row.question_sections;
    const sectionId = Number(row.section_id);
    const existing = sections.find((section) => section.id === sectionId);
    const minutes = minutesByQuestion.get(id) ?? null;
    const isSet = row.type === "di_stimulus";
    const count = isSet ? childCounts.get(id) ?? 0 : 1;
    if (existing) {
      existing.questionCount += count;
      existing.setCount += isSet ? 1 : 0;
      existing.minutes ??= minutes;
    } else {
      sections.push({ id: sectionId, minutes, name: (embedded as { name?: string } | null)?.name ?? "Unnamed section", questionCount: count, setCount: isSet ? 1 : 0 });
    }
  }

  return {
    courses: (courseResult.data ?? []).map((row) => ({ id: Number(row.id), kind: String(row.kind), title: String(row.title) })),
    sections,
    students: (studentResult.data ?? []).map((row) => ({ email: String(row.email), id: String(row.id), name: String(row.name) })),
  };
}
