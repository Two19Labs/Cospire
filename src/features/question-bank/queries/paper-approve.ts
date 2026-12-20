import "server-only";

import { linkImportRound } from "@/features/ars/queries/round-import";
import type { Profile } from "@/features/auth/types";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { matchSection } from "../import-review";
import type { StagedQuestion } from "../import-spec";
import { parseBatchId } from "../import-state";
import { normaliseSectionName } from "../list-params";
import { maxMockSections, normaliseMockText, parsePositiveInteger } from "../mock-form";
import type { PaperDecision, PaperSettings } from "../paper-import";
import {
  topicTestDurationMinutes,
  topicTestMaxAttempts,
  topicTestNegativeMarking,
  topicTestNegativeMarkingTypes,
  topicTestSectionTitle,
} from "../topic-test";
import { toSaveQuestionArgs, validateQuestion } from "../question-input";
import { paperQuestionIds, readBatchRows, type BatchRow, type SessionClient } from "./import-rows";
import { listSections } from "./list-sections";

// Approving a paper in one go (M2): every question the admin did not leave out
// goes into the bank or is linked to the question it already is, in paper order,
// each through the same `approve_question_import` the one-by-one review used.
//
// What arrives from the browser is untrusted. The staged rows are the truth for
// a question's type, its set and its duplicate verdict; the browser supplies
// only the fields an admin may correct, and each question is validated again
// with the validator the editor uses before anything is written. Approving is
// safe to repeat: a row already decided is skipped, so a retry after a refused
// or uncertain answer carries on where it stopped.

export interface PaperApprovalInput {
  batchId: string;
  items: Array<{ decision?: PaperDecision; parsed: StagedQuestion | null; position: number; skipped?: boolean }>;
  newSections: string[];
}

export interface PaperApproval {
  approved: number;
  left: number;
  linked: number;
  problems: string[];
}

const maxItems = 250;

const text = (value: unknown, fallback: string, max = 20000) => (typeof value === "string" ? value.slice(0, max) : fallback);
const strings = (value: unknown, fallback: string[], max = 200) =>
  Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string").slice(0, max).map((entry) => entry.slice(0, 20000)) : fallback;

// The fields an admin can correct, read defensively over the staged question.
function edited(staged: StagedQuestion, raw: unknown): StagedQuestion {
  if (typeof raw !== "object" || raw === null) return staged;
  const source = raw as Record<string, unknown>;
  const indexes = Array.isArray(source.correctOptions)
    ? source.correctOptions.filter((entry): entry is number => Number.isInteger(entry) && entry >= 0 && entry < 20)
    : staged.correctOptions;
  return {
    ...staged,
    accepted: strings(source.accepted, staged.accepted),
    body: text(source.body, staged.body),
    correctOptions: indexes,
    difficulty: text(source.difficulty, staged.difficulty, 20),
    images: strings(source.images, staged.images, 20),
    marks: text(source.marks, staged.marks, 10),
    options: strings(source.options, staged.options, 20),
    sectionName: text(source.sectionName, staged.sectionName, 80),
    solution: text(source.solution, staged.solution),
    solutionImages: strings(source.solutionImages, staged.solutionImages ?? [], 20),
    tolerance: text(source.tolerance, staged.tolerance, 20),
    topic: text(source.topic, staged.topic, 100),
  };
}

function linkTargets(staged: StagedQuestion, questionIdAt: (position: number) => number | null): number[] {
  const verdict = staged.duplicate;
  if (!verdict) return [];
  if (verdict.kind === "same") return [verdict.questionId];
  if (verdict.kind === "repeat") {
    const earlier = questionIdAt(verdict.position);
    return earlier === null ? [] : [earlier];
  }
  // A flagged sub-question is never linked on its own: a set links whole.
  if (verdict.kind === "possible" && staged.parentPosition === null) {
    return verdict.candidates.flatMap((candidate) => {
      if (candidate.source === "bank") return [candidate.questionId];
      const earlier = questionIdAt(candidate.position);
      return earlier === null ? [] : [earlier];
    });
  }
  return [];
}

async function linkRow(supabase: SessionClient, importId: number, questionId: number): Promise<boolean> {
  const { data: target } = await supabase.from("questions").select("id, archived_at").eq("id", questionId).maybeSingle();
  if (!target || target.archived_at !== null) return false;
  const { data, error } = await supabase
    .from("question_imports")
    .update({ question_id: questionId, status: "approved" })
    .eq("id", importId)
    .eq("status", "pending_review")
    .select("id");
  return !error && (data ?? []).length === 1;
}

// "Same set": each sub-question is linked to the bank set's in order, before the
// passage, so a set never ends up half linked. Returns what each row became.
async function linkSubQuestions(supabase: SessionClient, rows: BatchRow[], setRow: BatchRow, setId: number): Promise<Array<[number, number]> | null> {
  const children = rows.filter((entry) => entry.parsed?.parentPosition === setRow.position);
  const { data: bankChildren, error } = await supabase.from("questions").select("id").eq("parent_id", setId).order("id");
  if (error || !bankChildren || bankChildren.length !== children.length) return null;
  const linked: Array<[number, number]> = [];
  for (const [order, child] of children.entries()) {
    const target = Number(bankChildren[order].id);
    if (child.status === "approved" && child.questionId === target) {
      linked.push([child.position, target]);
      continue;
    }
    if (child.status !== "pending_review" || !(await linkRow(supabase, child.id, target))) return null;
    linked.push([child.position, target]);
  }
  return linked;
}

export async function approvePaperRows(admin: Profile, input: PaperApprovalInput): Promise<PaperApproval> {
  const batchId = parseBatchId(input.batchId);
  const result: PaperApproval = { approved: 0, left: 0, linked: 0, problems: [] };
  if (!batchId || !Array.isArray(input.items) || input.items.length > maxItems) {
    return { ...result, problems: ["That request was not valid."] };
  }
  const supabase = await createServerSupabaseClient();

  // Sections the admin chose to create for names the bank lacks. One that
  // already exists is the state asked for (23505).
  for (const raw of Array.isArray(input.newSections) ? input.newSections.slice(0, 20) : []) {
    const name = normaliseSectionName(raw);
    if (!name) continue;
    const { error } = await supabase.from("question_sections").insert({ name, org_id: admin.orgId, sort_order: 0 });
    if (error && error.code !== "23505") return { ...result, problems: [`The section ${name} could not be created.`] };
  }

  const [rows, sections] = await Promise.all([readBatchRows(supabase, batchId), listSections()]);
  const edits = new Map(input.items.map((item) => [item.position, item]));
  const decided = new Map(rows.filter((row) => row.status === "approved" && row.questionId !== null).map((row) => [row.position, row.questionId as number]));
  const questionIdAt = (position: number) => decided.get(position) ?? null;
  const done = new Set<number>();

  for (const row of rows) {
    if (row.status !== "pending_review" || done.has(row.id)) continue;
    const staged = row.parsed;
    const edit = edits.get(row.position);
    const name = `Question ${row.position + 1}`;

    if (!staged || edit?.skipped === true) {
      await supabase.from("question_imports").update({ status: "rejected" }).eq("id", row.id).eq("status", "pending_review");
      result.left += 1;
      continue;
    }

    // The type and the set a question belongs to come from the staged row, never
    // from the browser.
    const question = edited(staged, edit?.parsed);
    const decision = edit?.decision;
    const verdict = staged.duplicate;

    if (verdict?.kind === "same" || verdict?.kind === "repeat") {
      const target = linkTargets(staged, questionIdAt)[0];
      if (target !== undefined && (await linkRow(supabase, row.id, target))) {
        decided.set(row.position, target);
        result.linked += 1;
      } else result.problems.push(`${name} could not be linked to the question it repeats.`);
      continue;
    }

    let into: number | null = null;
    if (verdict?.kind === "possible" && staged.parentPosition === null) {
      if (!decision) {
        result.problems.push(`${name} needs a decision: is it the same question as one in the bank?`);
        continue;
      }
      const offered = linkTargets(staged, questionIdAt);
      if (decision.kind !== "add" && !offered.includes(Number(decision.questionId))) {
        result.problems.push(`${name} cannot be linked to that question.`);
        continue;
      }
      if (decision.kind === "link") {
        const target = Number(decision.questionId);
        const children = staged.type === "di_stimulus" ? await linkSubQuestions(supabase, rows, row, target) : [];
        if (children === null || !(await linkRow(supabase, row.id, target))) {
          result.problems.push(`${name} could not be linked.`);
          continue;
        }
        for (const [position, id] of children) {
          decided.set(position, id);
          const child = rows.find((entry) => entry.position === position);
          if (child) done.add(child.id);
        }
        decided.set(row.position, target);
        result.linked += 1;
        continue;
      }
      if (decision.kind === "into") into = Number(decision.questionId);
    }

    // Set membership (V2): a question may leave its set, or join the set
    // directly before it. Never a set reused from the bank, whose
    // sub-questions are linked in order.
    let parentPosition = staged.parentPosition;
    const asked = (edit?.parsed as { parentPosition?: unknown } | null | undefined)?.parentPosition;
    if (asked !== undefined && asked !== staged.parentPosition && staged.type !== "di_stimulus") {
      const reused = (position: number | null) => {
        if (position === null) return false;
        const set = rows.find((entry) => entry.position === position);
        const kind = set?.parsed?.duplicate?.kind;
        return kind === "same" || kind === "repeat" || edits.get(position)?.decision?.kind === "link";
      };
      const previous = rows.filter((entry) => entry.position < row.position && entry.parsed?.parentPosition == null).at(-1);
      const target = asked === null ? null : typeof asked === "number" && previous?.position === asked && previous.parsed?.type === "di_stimulus" ? asked : undefined;
      if (target === undefined || reused(staged.parentPosition) || reused(target)) {
        result.problems.push(`${name} cannot move into or out of that set.`);
        continue;
      }
      parentPosition = target;
    }

    let parentId: number | null = null;
    let sectionId = matchSection(question.sectionName, sections);
    if (parentPosition !== null) {
      parentId = questionIdAt(parentPosition);
      if (parentId === null) {
        result.problems.push(`${name} belongs to a set that was not approved first.`);
        continue;
      }
      const { data: parent } = await supabase.from("questions").select("section_id").eq("id", parentId).maybeSingle();
      if (!parent) {
        result.problems.push(`${name}'s set could not be found.`);
        continue;
      }
      sectionId = Number(parent.section_id);
    }
    const { problems, question: valid } = validateQuestion(
      {
        accepted: question.accepted,
        body: question.body,
        correctOptions: question.correctOptions,
        difficulty: question.difficulty,
        images: question.images ?? [],
        marks: question.marks,
        options: question.options,
        parentId,
        sectionId,
        solution: question.solution,
        solutionImages: question.solutionImages ?? [],
        tolerance: question.tolerance,
        topic: question.topic,
        type: staged.type,
      },
      admin.orgId,
    );
    if (!valid) {
      result.problems.push(`${name}: ${problems[0] ?? "it could not be checked"}`);
      continue;
    }

    if (into !== null) {
      const { data: target } = await supabase.from("questions").select("id, type, parent_id, archived_at").eq("id", into).maybeSingle();
      if (!target || target.archived_at !== null || target.type !== staged.type || target.parent_id !== null || staged.type === "di_stimulus") {
        result.problems.push(`${name} cannot be saved as a corrected version of that question.`);
        continue;
      }
      const { error } = await supabase.rpc("approve_question_import_into", { ...toSaveQuestionArgs(valid, into), p_import_id: row.id, p_question_id: into });
      if (error) {
        result.problems.push(`${name} could not be saved as a corrected version.`);
        continue;
      }
      decided.set(row.position, into);
      result.approved += 1;
      continue;
    }

    const args: Record<string, unknown> = { ...toSaveQuestionArgs(valid, null), p_import_id: row.id };
    delete args.p_question_id;
    const { data: savedId, error } = await supabase.rpc("approve_question_import", args);
    if (error || savedId === null) {
      result.problems.push(`${name} could not be added to the bank.`);
      continue;
    }
    decided.set(row.position, Number(savedId));
    result.approved += 1;
  }
  return result;
}

const buildErrors: Record<string, string> = {
  archived: "A question in the paper has been archived since it was approved. Restore it, or build the mock by hand.",
  duration: "The section minutes must add up exactly to the full duration.",
  empty: "Nothing was approved, so there is nothing to build a mock from.",
  failed: "The mock could not be saved.",
  invalid: "Check the title, duration, attempt limit and penalty.",
  minutes: "With a timer per section, every section needs its minutes.",
  pending: "Decide every question first. A mock built now would leave the undecided ones out.",
  questions: "Some of the paper's questions could not be read. Reload and try again.",
  structure: "The database refused that mock structure.",
  "too-many-sections": "The paper uses more sections than one mock can time separately. Use one overall timer.",
};

// The mock a decided paper makes: its questions in paper order, in the paper's
// sections, through the same `save_mock` the builder uses. Left a draft: access
// and publishing are the mock page's own steps.
async function buildBatchMock(rawBatchId: string, settings: PaperSettings, topicTest: boolean, idempotent = false): Promise<{ error: string } | { mockId: number }> {
  const batchId = parseBatchId(rawBatchId);
  if (!batchId) return { error: buildErrors.failed };
  const supabase = await createServerSupabaseClient();
  const rows = await readBatchRows(supabase, batchId);
  if (rows.some((row) => row.status === "pending_review")) return { error: buildErrors.pending };
  // V2 lets a question leave or join a set, and the staged row keeps the
  // read's grouping, so there the database's own parent links decide what is
  // top level: a question is a sub-question only when its set is in this paper.
  let topIds = paperQuestionIds(rows);
  if (idempotent) {
    const positionOf = new Map<number, number>();
    for (const row of rows) {
      if (row.status === "approved" && row.questionId !== null && !positionOf.has(row.questionId)) positionOf.set(row.questionId, row.position);
    }
    const { data: links, error: linkError } = await supabase.from("questions").select("id, parent_id").in("id", [...positionOf.keys()]);
    if (linkError || !links) return { error: buildErrors.questions };
    const inPaper = new Set(positionOf.keys());
    const order = Array.isArray(settings.order) ? settings.order.filter((entry): entry is number => Number.isInteger(entry)) : [];
    const rank = (id: number) => {
      const at = order.indexOf(positionOf.get(id) ?? -1);
      return at < 0 ? order.length + (positionOf.get(id) ?? 0) : at;
    };
    topIds = links
      .filter((link) => link.parent_id === null || !inPaper.has(Number(link.parent_id)))
      .map((link) => Number(link.id))
      .sort((a, b) => rank(a) - rank(b) || (positionOf.get(a) ?? 0) - (positionOf.get(b) ?? 0));
  }
  if (topIds.length === 0) return { error: buildErrors.empty };

  const { data: questions, error } = await supabase
    .from("questions")
    .select("id, type, section_id, archived_at, question_sections(name)")
    .in("id", topIds);
  if (error || !questions || questions.length !== topIds.length) return { error: buildErrors.questions };
  if (questions.some((row) => row.archived_at !== null)) return { error: buildErrors.archived };

  const stimulusIds = questions.filter((row) => row.type === "di_stimulus").map((row) => row.id);
  const childrenOf = new Map<number, number[]>();
  if (stimulusIds.length > 0) {
    const { data: children, error: childError } = await supabase.from("questions").select("id, parent_id, archived_at").in("parent_id", stimulusIds).order("id");
    if (childError) return { error: buildErrors.questions };
    if ((children ?? []).some((row) => row.archived_at !== null)) return { error: buildErrors.archived };
    for (const child of children ?? []) {
      if (child.parent_id !== null) childrenOf.set(child.parent_id, [...(childrenOf.get(child.parent_id) ?? []), child.id]);
    }
  }

  const byId = new Map(questions.map((row) => [row.id, row]));
  const paperSections: Array<{ id: number; name: string; questions: number[] }> = [];
  for (const id of topIds) {
    const row = byId.get(id)!;
    const embedded = Array.isArray(row.question_sections) ? row.question_sections[0] : row.question_sections;
    let section = paperSections.find((entry) => entry.id === row.section_id);
    if (!section) {
      section = { id: row.section_id, name: (embedded as { name?: string } | null)?.name ?? "Section", questions: [] };
      paperSections.push(section);
    }
    section.questions.push(id, ...(childrenOf.get(id) ?? []));
  }

  const title = normaliseMockText(settings.title);
  const duration = topicTest ? topicTestDurationMinutes : parsePositiveInteger(settings.durationMinutes, 1440);
  const maxAttempts = topicTest ? topicTestMaxAttempts : parsePositiveInteger(settings.maxAttempts, 100);
  const negative = topicTest
    ? Number(topicTestNegativeMarking)
    : /^\d+(?:\.\d{1,2})?$/.test(String(settings.negativeMarking).trim()) ? Number(settings.negativeMarking) : NaN;
  if (!title || title.length > 160 || duration === null || maxAttempts === null || !Number.isFinite(negative) || negative > 100) return { error: buildErrors.invalid };

  const sectional = !topicTest && settings.sectional === true;
  if (sectional && paperSections.length > maxMockSections) return { error: buildErrors["too-many-sections"] };
  const minutesFor = (name: string) => {
    const entry = Object.entries(settings.sectionMinutes ?? {}).find(([key]) => key.trim().toLowerCase() === name.trim().toLowerCase());
    return parsePositiveInteger(entry?.[1] ?? null, 1440);
  };
  let sections: Array<{ durationMinutes: number | null; marks: number | null; questions: number[]; title: string }> = topicTest
    ? [{ durationMinutes: null, marks: null, questions: paperSections.flatMap((section) => section.questions), title: topicTestSectionTitle }]
    : paperSections.map((section) => ({
        durationMinutes: sectional ? minutesFor(section.name) : null,
        marks: null,
        questions: section.questions,
        title: section.name,
      }));
  if (sectional) {
    if (sections.some((section) => section.durationMinutes === null)) return { error: buildErrors.minutes };
    if (sections.reduce((sum, section) => sum + (section.durationMinutes ?? 0), 0) !== duration) return { error: buildErrors.duration };
  } else if (!topicTest && sections.length > maxMockSections) {
    sections = [{ durationMinutes: null, marks: null, questions: paperSections.flatMap((section) => section.questions), title: "All questions" }];
  }

  // A second approval of the same paper (reopened popup, double click) returns the
  // mock the first one built instead of creating a twin. A topic test never
  // takes that shortcut: another module can hold a test with the same title and
  // first question, and the caller may delete the row it just built if the
  // module append fails, so it must always be a fresh row of this call's own.
  // ponytail: matched by title + the paper's first question; a question_imports.mock_id column if that ever misfires.
  if (!topicTest && !idempotent) {
    const { data: twins } = await supabase
      .from("mock_questions").select("mock_id, mocks!inner(title)")
      .eq("question_id", topIds[0]).eq("mocks.title", title).eq("mocks.is_topic_test", false).limit(1);
    if (twins?.[0]) return { mockId: Number(twins[0].mock_id) };
  }

  const args = {
    p_allow_mobile: topicTest ? true : settings.allowMobile === true,
    p_duration_minutes: duration,
    p_instructions: typeof settings.instructions === "string" ? settings.instructions.trim().slice(0, 20000) : "",
    p_max_attempts: maxAttempts,
    p_negative_marking: negative,
    p_negative_marking_types: topicTest
      ? [...topicTestNegativeMarkingTypes]
      : ["mcq", "mcq_multi", "numerical"].filter((type) => (settings.negativeTypes ?? []).includes(type)),
    p_proctoring_enabled: topicTest ? false : settings.proctoring === true,
    p_sections: sections,
    p_title: title,
  };
  const { data: mockId, error: saveError } = idempotent
    ? await supabase.rpc("save_imported_mock", { ...args, p_batch_id: batchId })
    : await supabase.rpc("save_mock", { ...args, p_mock_id: null });
  if (saveError || mockId === null) return { error: saveError?.code === "23514" ? buildErrors.structure : buildErrors.failed };

  if (topicTest) {
    // Flag and publish in one update: `is_topic_test` needs proctoring off,
    // which save_mock already wrote, and students can take it straight away.
    const { data: flagged, error: flagError } = await supabase
      .from("mocks")
      .update({ is_topic_test: true, status: "published" })
      .eq("id", Number(mockId))
      .select("id");
    if (flagError || (flagged ?? []).length !== 1) {
      await supabase.from("mocks").delete().eq("id", Number(mockId));
      return { error: buildErrors.failed };
    }
    return { mockId: Number(mockId) };
  }

  // An import started from an ARS aptitude round (D8) links the new mock to it.
  await linkImportRound(batchId, Number(mockId));
  return { mockId: Number(mockId) };
}

export async function buildMockFromBatch(rawBatchId: string, settings: PaperSettings, idempotent = false): Promise<{ error: string } | { mockId: number }> {
  return buildBatchMock(rawBatchId, settings, false, idempotent);
}

// A topic test from a decided paper: published, unproctored, one untimed
// section, retakes allowed. Added to its module by the caller's action.
export async function buildTopicTestFromBatch(rawBatchId: string, settings: PaperSettings): Promise<{ error: string } | { mockId: number }> {
  return buildBatchMock(rawBatchId, settings, true);
}
