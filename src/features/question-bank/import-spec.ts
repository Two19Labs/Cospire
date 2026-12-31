// Reading a language model's answer back into questions for review.
//
// The mechanism the founder agreed on 2026-09-16: a standard prompt run in the
// model the Client already has, with a question document attached, and the
// answer pasted in here. No API key, no per-call bill, no Google account.
//
// **Pasted output is untrusted input.** It came from a model reading a document
// nobody here has seen. So this is lenient about NAMES -- "question", "stem" and
// "text" all mean the body -- and strict about VALUES, the same asymmetry as the
// ARS importer: a wrong name is a synonym, a wrong value is a wrong answer key.
//
// Nothing parsed here reaches `questions`. It is staged in `question_imports`
// and an admin approves each question by hand (Annexure A). A question the
// parser could not fully read is still staged, carrying its problems, so the
// admin fixes it on the review screen instead of losing it.
//
// Pure and dependency-free so it can be tested against pastes a model really
// produces.

import { extractJsonBlock } from "@/features/ars/import-spec";

import type { Verdict } from "./duplicates";
import { parseNumericalAnswer } from "./numerical";
import {
  hasRepeatedOption,
  maxAcceptedForms,
  maxOptions,
  optionTextMaxLength,
  questionBodyMaxLength,
  solutionMaxLength,
  normaliseTopic,
  topicMaxLength,
  type QuestionType,
} from "./question-input";

export const maxQuestionsPerImport = 200;
const sourceMaxLength = 5000;

// What is staged for one question, in the editor's own terms so the review
// screen can open it without translation.
export interface StagedQuestion {
  accepted: string[];
  body: string;
  correctOptions: number[];
  difficulty: string;
  // Whether the bank already holds it (D22-D24), decided once at staging. Absent
  // on rows staged before duplicate detection existed.
  duplicate?: Verdict;
  // The figure numbers this question referred to, in the order they appeared.
  // What the text asked for; `images` is what it got.
  figures: number[];
  // Image paths resolved from `figures` when the document was a Word upload.
  // Empty for a plain paste, where there is nothing on this side to resolve to.
  images: string[];
  // Image paths resolved from `solutionFigures` the same way.
  solutionImages: string[];
  marks: string;
  // Notes the admin should read but that do not stop approval.
  notes: string[];
  // Where the AI reply originally placed a figure that layout moved here:
  // figure number -> item position (and whether it was in the solution).
  // Absent on older staged rows.
  placedFrom?: Record<number, { inSolution?: boolean; position: number }>;
  options: string[];
  // For a DI sub-question: the position, within this import, of its passage.
  parentPosition: number | null;
  // The time limit the paper states for this question's section, if any. Read
  // from the answer's top-level "sections" list; absent on older staged rows.
  sectionMinutes?: number | null;
  sectionName: string;
  solution: string;
  // The figure numbers the solution referred to, in the order they appeared.
  solutionFigures: number[];
  source: string;
  tolerance: string;
  topic: string;
  type: QuestionType;
}

export interface ImportedItem {
  // Null when the entry could not be read as a question at all.
  parsed: StagedQuestion | null;
  position: number;
  // Reasons it cannot be approved as it stands.
  problems: string[];
  raw: Record<string, unknown>;
}

export interface QuestionImportOutcome {
  documentName: string | null;
  // Reasons the whole paste was refused. Per-question problems are on the items.
  problems: string[];
  items: ImportedItem[];
}

// ---------------------------------------------------------------------------
// Forgiving readers
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readText(source: Record<string, unknown>, ...names: string[]): string {
  for (const name of names) {
    const value = source[name];
    if (typeof value === "string" && value.trim() !== "") return value.replace(/\r\n/g, "\n").trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
}

function readValue(source: Record<string, unknown>, ...names: string[]): unknown {
  for (const name of names) {
    if (source[name] !== undefined && source[name] !== null && source[name] !== "") return source[name];
  }
  return undefined;
}

function readList(source: Record<string, unknown>, ...names: string[]): unknown[] {
  for (const name of names) {
    if (Array.isArray(source[name])) return source[name] as unknown[];
  }
  return [];
}

function normaliseWord(raw: string): string {
  return raw.trim().toLowerCase().replace(/[\s_-]+/g, " ");
}

const quant = "Quantitative Aptitude";
const reasoning = "Logical Reasoning";
const interpretation = "Data Interpretation";
const verbal = "Verbal Ability and Reading Comprehension";
const sectionAliases: Record<string, string> = {
  aptitude: quant,
  qa: quant,
  quant,
  quantitative: quant,
  "quantitative ability": quant,
  "quantitative aptitude": quant,
  "quantitative reasoning": quant,
  quants: quant,
  "logical ability": reasoning,
  "logical reasoning": reasoning,
  logic: reasoning,
  lr: reasoning,
  reasoning,
  "data analysis": interpretation,
  "data interpretation": interpretation,
  di: interpretation,
  varc: verbal,
  verbal,
  "verbal ability": verbal,
  "verbal ability and reading comprehension": verbal,
  "critical reasoning": "Critical Reasoning",
  math: "Maths",
  mathematics: "Maths",
  maths: "Maths",
};

const smallWords = new Set(["and", "for", "in", "of", "on", "or", "the", "to"]);

// "DATA INTERPRETATION" and "data interpretation" both become "Data
// Interpretation". A short name in capitals ("GK", "DILR") stays one.
function titleCase(name: string): string {
  const shouting = name === name.toUpperCase() && !/^[A-Z]{1,5}$/.test(name);
  return (shouting ? name.toLowerCase() : name)
    .split(" ")
    .map((word) => (/^[A-Z]{6,}$/.test(word) ? word.toLowerCase() : word))
    .map((word, index) => (index > 0 && smallWords.has(word.toLowerCase()) ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(" ");
}

// One spelling for each section however a paper writes it: "Section 2: DATA
// INTERPRETATION (10 questions)", "data-interpretation" and "DI" are all "Data
// Interpretation". Maths and Quantitative Aptitude are kept apart: different
// syllabuses (owner, 2026-12-30).
export function normaliseSectionName(raw: string): string {
  const collapsed = raw.trim().replace(/\s+/g, " ");
  if (!collapsed) return "";
  const bare =
    collapsed
      .replace(/^(?:section|part)\s+(?:[ivx]+|\d+|[a-h])\s*[:.\-–)]\s*/i, "")
      .replace(/\s*[([][^)\]]*[)\]]\s*$/, "")
      .replace(/\s*[:.]+$/, "")
      .trim() || collapsed;
  const key = bare.toLowerCase().replace(/&/g, " and ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return sectionAliases[key] ?? sectionAliases[key.replace(/ (?:section|questions)$/, "")] ?? titleCase(bare);
}

// ---------------------------------------------------------------------------
// Vocabulary
// ---------------------------------------------------------------------------

const typeWords: Record<string, QuestionType | "set"> = {
  "di": "set",
  "di set": "set",
  "di stimulus": "set",
  "data interpretation": "set",
  "caselet": "set",
  "comprehension": "set",
  "passage": "set",
  "rc": "set",
  "set": "set",
  "integer": "numerical",
  "mcq": "mcq",
  "mcq multi": "mcq_multi",
  "msq": "mcq_multi",
  "multi": "mcq_multi",
  "multiple": "mcq_multi",
  "multiple choice": "mcq",
  "multiple correct": "mcq_multi",
  "multiple select": "mcq_multi",
  "essay": "essay",
  "long answer": "essay",
  "numeric": "numerical",
  "numerical": "numerical",
  "single": "mcq",
  "single choice": "mcq",
  "single correct": "mcq",
  "tita": "numerical",
  "type in the answer": "numerical",
  "wat": "essay",
  "written ability test": "essay",
};

const difficultyWords: Record<string, string> = {
  difficult: "hard",
  e: "easy",
  easy: "easy",
  h: "hard",
  hard: "hard",
  high: "hard",
  low: "easy",
  m: "medium",
  medium: "medium",
  moderate: "medium",
  simple: "easy",
  tough: "hard",
};

// Figure markers, in both shapes the prompt allows.
//
// `[[figure:3]]` is what the Word importer writes, having already taken picture
// 3 out of the document. The number is the only link between the two, so it is
// carried through to staging and resolved to an image path there. A bare
// `[[figure]]` is what a model writes when it reads a document directly, with no
// picture on this side to link to, so it stays what it always was: a note
// telling the admin to paste the image in on the review screen.
//
// The marker itself never reaches the question. It is scaffolding between the
// document and the bank, and a question body reading "[[figure:3]]" in front of
// a student would be a defect.
// The alternation is ordered longest first, and must stay that way. With
// `fig` before `figure`, `[[figure:3]]` matches on `fig`, the `ure:3` is then
// eaten by the trailing `[^\]]*`, and the number is silently lost: the marker
// still disappears from the text, so the only visible symptom is a figure that
// never attaches to anything.
const figureMarker = /\[\[\s*(?:figure|diagram|picture|image|graph|chart|table|fig)\s*[:#-]?\s*(\d{1,3})?[^\]]*\]\]/gi;

interface FigureScan {
  // The numbers this text referred to, in order, deduplicated.
  numbers: number[];
  text: string;
  // A marker carrying no number.
  unnumbered: boolean;
}

function takeFigures(text: string): FigureScan {
  const numbers: number[] = [];
  let unnumbered = false;

  const stripped = text.replace(figureMarker, (_whole: string, digits: string | undefined) => {
    if (digits === undefined) {
      unnumbered = true;
      return "";
    }
    const n = Number(digits);
    if (Number.isInteger(n) && n >= 1 && !numbers.includes(n)) numbers.push(n);
    return "";
  });

  return {
    numbers,
    text: stripped.replace(/[ \t]{2,}/g, " ").replace(/\n{3,}/g, "\n\n").trim(),
    unnumbered,
  };
}

// ---------------------------------------------------------------------------
// Answers
// ---------------------------------------------------------------------------

// "(a) 24", "A. 24", "B) 30": the paper's own lettering copied into each option.
// Taken off only when every option carries the next letter in turn, so an
// option that merely starts with a capital and a full stop is left alone.
function stripOptionLetters(options: string[]): string[] {
  const prefix = /^\(?([a-j])\s*[.):]\s+|^\(([a-j])\)\s*/i;
  const letters = options.map((option) => option.match(prefix));
  const lettered =
    options.length >= 2 &&
    letters.every((match, index) => match && (match[1] ?? match[2]).toLowerCase().charCodeAt(0) - 97 === index);
  return lettered ? options.map((option) => option.replace(prefix, "").trim()) : options;
}

// "B", "(b)", "Option C", the option's own text, or a 1-based number. Text is
// tried first: with options "2", "3", "4" an answer of "3" means the option
// reading 3, not the third option.
function readChoice(answer: string, options: string[]): number | null {
  const text = answer.trim();
  if (text === "") return null;

  const byText = options.findIndex((option) => option.trim().toLowerCase() === text.toLowerCase());
  if (byText >= 0) return byText;

  const letter =
    text.match(/^(?:option\s*)?\(?([a-j])\)?[.)]?$/i) ??
    // "(B) 24", "B) 24", "Option B: 24": the letter is the answer, the rest an echo.
    text.match(/^(?:option\s*)?\(?([a-j])(?:\)|\s*[.:\-)])\s*\S/i);
  if (letter) {
    const index = letter[1].toLowerCase().charCodeAt(0) - 97;
    return index < options.length ? index : null;
  }

  if (/^\d{1,2}$/.test(text)) {
    const index = Number(text) - 1;
    return index >= 0 && index < options.length ? index : null;
  }

  return null;
}

// "1,200" -> "1200", "₹ 450" -> "450", "24 cm" -> "24", "35%" -> "35". Only when
// what is left is a number the answer box can compare; otherwise unchanged, so
// the admin sees the original and the problem it raises.
function tidyTypedAnswer(form: string): string {
  if (parseNumericalAnswer(form) !== null) return form;
  const tidy = form
    .replace(/(\d),(?=\d{2,3}\b)/g, "$1")
    .replace(/^(?:₹|rs\.?|inr|\$)\s*/i, "")
    .replace(/\s*(?:%|[a-z°²³]+\.?)$/i, "")
    .trim();
  return parseNumericalAnswer(tidy) !== null ? tidy : form;
}

function answerParts(value: unknown, split: boolean): string[] {
  if (Array.isArray(value)) return value.map((entry) => String(entry ?? "").trim()).filter(Boolean);
  if (typeof value === "number") return [String(value)];
  if (typeof value !== "string") return [];
  if (!split) return [value.trim()].filter(Boolean);
  // "A, C", "A and C", "A & C", "A; C". A bare "AC" is two letters too.
  const parts = value.split(/\s*(?:,|;|&|\band\b)\s*/i).map((part) => part.trim()).filter(Boolean);
  if (parts.length === 1 && /^[a-j]{2,10}$/i.test(parts[0])) return parts[0].split("");
  if (parts.length === 1 && /^[a-j](?:\s+[a-j])+$/i.test(parts[0])) return parts[0].split(/\s+/);
  return parts;
}

// ---------------------------------------------------------------------------
// One question
// ---------------------------------------------------------------------------

interface Inherited {
  difficulty: string;
  sectionName: string;
  topic: string;
}

function readQuestion(
  raw: Record<string, unknown>,
  where: string,
  inherited: Inherited | null,
): { parsed: StagedQuestion | null; problems: string[] } {
  const problems: string[] = [];
  const notes: string[] = [];

  const typeWord = readText(raw, "type", "questionType", "question_type", "kind", "format");
  let type: QuestionType | "set" | null = typeWord ? typeWords[normaliseWord(typeWord)] ?? null : null;

  // A model sometimes writes options as {"A": "24", "B": "30"}: same thing.
  const optionMap = ["options", "choices"].map((name) => raw[name]).find(isRecord);
  const optionList = optionMap ? Object.values(optionMap) : readList(raw, "options", "choices", "answers_options", "alternatives");
  const options = stripOptionLetters(
    optionList.map((option) =>
      isRecord(option) ? readText(option, "text", "label", "value", "option") : String(option ?? "").trim(),
    ),
  );

  if (typeWord && !type) {
    problems.push(`${where}: "${typeWord}" is not a question type this bank holds.`);
  }
  // No type given: options mean a choice question, none means a typed answer.
  if (!typeWord) type = options.length > 0 ? "mcq" : "numerical";
  if (type === "set") {
    problems.push(`${where}: a DI set cannot sit inside another set.`);
    type = null;
  }

  const rawBody = readText(raw, "question", "body", "stem", "text", "prompt");
  const bodyScan = takeFigures(rawBody);
  const body = bodyScan.text;
  const figures = [...bodyScan.numbers];
  let unnumbered = bodyScan.unnumbered;
  if (body === "" && figures.length === 0 && !unnumbered) problems.push(`${where}: the question text is missing.`);
  if (body.length > questionBodyMaxLength) problems.push(`${where}: the question is longer than ${questionBodyMaxLength} characters.`);

  // A figure inside an answer option: kept, because the bytes exist and losing
  // them would be worse, but always flagged. Images attach to a question as a
  // set, so an image that belongs in one option cannot be shown in its place,
  // and the honest fix is for the admin to retype the option.
  const cleanOptions = options.map((option) => takeFigures(option));
  for (const option of cleanOptions) {
    for (const n of option.numbers) if (!figures.includes(n)) figures.push(n);
    if (option.unnumbered) unnumbered = true;
  }
  const optionFigures = cleanOptions.flatMap((option) => option.numbers);
  if (cleanOptions.some((option) => option.numbers.length > 0 || option.unnumbered)) {
    notes.push(
      optionFigures.length > 0
        ? `An option contains ${optionFigures.length === 1 ? `figure ${optionFigures[0]}` : `figures ${optionFigures.join(", ")}`}. It is attached to the question; retype the option so it reads on its own.`
        : "An option contains a figure. Add it as an image, or retype the option.",
    );
  }

  let correctOptions: number[] = [];
  let accepted: string[] = [];
  let tolerance = "";
  const answer = readValue(raw, "answer", "correct", "correctAnswer", "correct_answer", "key", "answerKey");

  if (type === "mcq" || type === "mcq_multi") {
    if (options.length < 2) problems.push(`${where}: a choice question needs at least two options.`);
    if (hasRepeatedOption(options)) problems.push(`${where}: two options are the same. Change one of them.`);
    if (options.length > maxOptions) problems.push(`${where}: at most ${maxOptions} options are allowed.`);
    if (options.some((option) => option.length > optionTextMaxLength)) problems.push(`${where}: an option is too long.`);

    const parts = answerParts(answer, type === "mcq_multi");
    const picked = parts.map((part) => readChoice(part, options));
    if (parts.length === 0) {
      problems.push(`${where}: no answer was given. Mark the correct option.`);
    } else if (picked.some((index) => index === null)) {
      problems.push(`${where}: the answer "${parts.join(", ")}" does not match any option. Mark the correct one.`);
    } else {
      correctOptions = [...new Set(picked as number[])];
      // A model sometimes calls a multi-answer question a plain MCQ. Two
      // correct options is not ambiguous, so the type follows the key.
      if (type === "mcq" && correctOptions.length > 1) {
        type = "mcq_multi";
        notes.push("Two or more answers were given, so this is set as multiple correct.");
      }
    }
  }

  // An essay carries no key and no options: it is marked by a person against
  // the prompt. Either given is the model guessing, so both are dropped and
  // said so, rather than refused -- the paper is right, the extras are not.
  if (type === "essay") {
    if (options.length > 0) notes.push("Options were given for an essay and were left out: an essay has no options.");
    if (answerParts(answer, false).length > 0) {
      notes.push("An answer was given for an essay and was left out: an essay is marked by a person, not against a key.");
    }
  }

  if (type === "numerical") {
    if (options.length > 0) notes.push("Options were given for a typed-answer question and were left out.");
    accepted = answerParts(answer, false).flatMap((part) => part.split(/\s*(?:\bor\b|\|)\s*/i)).filter(Boolean);
    const tidied = accepted.map(tidyTypedAnswer);
    if (tidied.some((form, index) => form !== accepted[index])) {
      notes.push(`The answer "${accepted.join(" / ")}" was read as "${tidied.join(" / ")}". Check it.`);
    }
    accepted = [...new Set(tidied)].slice(0, maxAcceptedForms);
    if (accepted.length === 0) {
      problems.push(`${where}: no answer was given. Enter the correct answer.`);
    } else if (accepted.some((form) => parseNumericalAnswer(form) === null)) {
      problems.push(`${where}: the answer "${accepted.join(" / ")}" is not a number the answer box can compare.`);
    }
    const rawTolerance = readValue(raw, "tolerance", "range", "margin");
    if (typeof rawTolerance === "number" && rawTolerance >= 0) tolerance = String(rawTolerance);
    else if (typeof rawTolerance === "string" && /^\d+(\.\d+)?$/.test(rawTolerance.trim())) tolerance = rawTolerance.trim();
  }

  const sectionName = normaliseSectionName(
    readText(raw, "section", "sectionName", "section_name", "area", "subject") || inherited?.sectionName || "",
  );
  if (!sectionName) notes.push("No section was given. Choose one before approving.");

  const topic = normaliseTopic(readText(raw, "topic", "subtopic", "chapter", "concept") || inherited?.topic || "")
    .slice(0, topicMaxLength);
  if (!topic) problems.push(`${where}: no topic was given. Every question needs one.`);

  const difficultyWord = readText(raw, "difficulty", "level", "difficultyLevel");
  const difficulty = difficultyWord ? difficultyWords[normaliseWord(difficultyWord)] ?? "" : inherited?.difficulty ?? "";
  if (!difficulty) problems.push(`${where}: no difficulty was given. Choose easy, medium or hard.`);

  const marksValue = readValue(raw, "marks", "mark", "score", "points");
  const marks =
    typeof marksValue === "number" && marksValue > 0
      ? String(marksValue)
      : typeof marksValue === "string" && /^\d{1,3}(\.\d{1,2})?$/.test(marksValue.trim())
        ? marksValue.trim()
        : "";

  const solutionScan = takeFigures(readText(raw, "solution", "explanation", "workings", "working"));
  const solution = solutionScan.text.slice(0, solutionMaxLength);
  const solutionFigures = [...solutionScan.numbers];
  const source = readText(raw, "source", "original", "sourceText", "source_text").slice(0, sourceMaxLength);
  if (unnumbered) notes.push("The document has a figure here. Paste or upload it before approving.");
  if (solutionScan.unnumbered) notes.push("The solution has a figure here. Paste or upload it before approving.");

  if (!type) return { parsed: null, problems };

  return {
    parsed: {
      accepted,
      body: body.slice(0, questionBodyMaxLength),
      correctOptions,
      difficulty,
      figures,
      images: [],
      marks,
      notes,
      options: cleanOptions.map((option) => option.text).slice(0, maxOptions),
      parentPosition: null,
      sectionName,
      solution,
      solutionFigures,
      solutionImages: [],
      source,
      tolerance,
      topic,
      type,
    },
    problems,
  };
}

function readSet(
  raw: Record<string, unknown>,
  where: string,
): { stimulus: StagedQuestion | null; problems: string[]; children: Record<string, unknown>[] } {
  const problems: string[] = [];
  const notes: string[] = [];

  const scan = takeFigures(readText(raw, "passage", "stimulus", "body", "question", "text", "data"));
  const body = scan.text;
  if (body === "" && scan.numbers.length === 0 && !scan.unnumbered) {
    problems.push(`${where}: the set's passage or chart description is missing.`);
  }
  if (scan.unnumbered) notes.push("The set's chart or table is a figure. Paste or upload it before approving.");

  const children = readList(raw, "questions", "subQuestions", "sub_questions", "items", "children").filter(isRecord);
  if (children.length === 0) problems.push(`${where}: the set has no sub-questions.`);

  const sectionName = normaliseSectionName(readText(raw, "section", "sectionName", "section_name", "area", "subject"));
  if (!sectionName) notes.push("No section was given. Choose one before approving.");
  const topic = normaliseTopic(readText(raw, "topic", "subtopic", "chapter", "concept")).slice(0, topicMaxLength);
  if (!topic) problems.push(`${where}: no topic was given. Every question needs one.`);
  const difficultyWord = readText(raw, "difficulty", "level");
  const difficulty = difficultyWord ? difficultyWords[normaliseWord(difficultyWord)] ?? "" : "";
  if (!difficulty) problems.push(`${where}: no difficulty was given. Choose easy, medium or hard.`);

  return {
    children,
    problems,
    stimulus: {
      accepted: [],
      body: body.slice(0, questionBodyMaxLength),
      correctOptions: [],
      difficulty,
      figures: scan.numbers,
      images: [],
      marks: "0",
      notes,
      options: [],
      parentPosition: null,
      sectionName,
      solution: "",
      solutionFigures: [],
      solutionImages: [],
      source: readText(raw, "source", "original", "sourceText").slice(0, sourceMaxLength),
      tolerance: "",
      topic,
      type: "di_stimulus",
    },
  };
}

// ---------------------------------------------------------------------------
// The whole paste
// ---------------------------------------------------------------------------

function sectionKey(name: string): string {
  return normaliseSectionName(name).replace(/\s+/g, " ").toLowerCase();
}

function ordinal(n: number): string {
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

// "sections": [{ "name": "VARC", "minutes": 40 }] -> VARC -> 40. Whole minutes
// within a mock's limit only; anything else is ignored rather than guessed at.
function sectionMinutesByName(entries: unknown[]): Map<string, number> {
  const minutes = new Map<string, number>();
  for (const entry of entries) {
    if (!isRecord(entry)) continue;
    const name = sectionKey(readText(entry, "name", "section", "title"));
    const value = Number(readValue(entry, "minutes", "duration", "time"));
    if (name && Number.isInteger(value) && value >= 1 && value <= 1440 && !minutes.has(name)) minutes.set(name, value);
  }
  return minutes;
}

// Arrays whose objects are questions. Anything else (sections, options, figure
// numbers) is not counted, so "after question 38" matches the paper's own count.
const questionLists = new Set(["", "questions", "items", "data", "mcqs", "subquestions", "sub_questions", "children"]);

// Where an answer that does not parse stopped: how many questions are whole
// before the break, and whether it simply ended (cut off) or went wrong inside.
// A DI set counts its sub-questions, not itself, as the paper numbers them.
export function describeBrokenJson(whole: string, parserMessage = ""): string {
  // The parser names the character it gave up at; questions closed before it are whole.
  const stopped = Number(parserMessage.match(/position (\d+)/)?.[1]);
  const text = Number.isInteger(stopped) ? whole.slice(0, stopped) : whole;
  const stack: Array<{ open: string; key: string; start: number }> = [];
  let count = 0;
  let key = "";
  let inString = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"') {
      let end = index + 1;
      while (end < text.length && text[end] !== '"') end += text[end] === "\\" ? 2 : 1;
      if (end >= text.length) {
        inString = true;
        break;
      }
      let next = end + 1;
      while (next < text.length && /\s/.test(text[next])) next += 1;
      if (text[next] === ":") key = text.slice(index + 1, end).toLowerCase();
      index = end;
    } else if (char === "{" || char === "[") {
      stack.push({ key, open: char, start: count });
      key = "";
    } else if (char === "}" || char === "]") {
      const frame = stack.pop();
      const parent = stack[stack.length - 1];
      if (frame?.open === "{" && parent?.open === "[" && questionLists.has(parent.key) && count === frame.start) count += 1;
    }
  }
  const after = count === 0 ? "before the first question is complete" : `after question ${count}`;
  const cut = Number.isInteger(stopped) ? stopped >= whole.length : inString || stack.length > 0;
  return cut
    ? `That is not valid JSON: the answer stops ${after}, so it was cut off. Ask the model to continue, or paste its whole answer, from the first { to the last }, without editing it.`
    : `That is not valid JSON: it goes wrong ${after}. Usually a " quote mark inside a question's text is not escaped: change it to ' there, or ask the model to fix its JSON. Otherwise copy the whole answer again, from the first { to the last }.`;
}

// The paper's own name for each staged item, the same one the parser puts in its
// problems: "Logical Reasoning, Q1 (16th overall)". Numbering restarts in each
// section and counts every answerable question, DI sub-questions included.
export function labelPaperItems(items: ReadonlyArray<{ parsed: { sectionName: string; type: string } | null }>): string[] {
  const perSection = new Map<string, number>();
  let overall = 0;
  return items.map((item) => {
    const section = item.parsed?.sectionName ?? "";
    if (item.parsed?.type === "di_stimulus") return `${section ? `${section}, ` : ""}DI set before question ${overall + 1}`;
    overall += 1;
    if (!section) return `Question ${overall}`;
    const count = (perSection.get(sectionKey(section)) ?? 0) + 1;
    perSection.set(sectionKey(section), count);
    return `${section}, Q${count} (${ordinal(overall)} overall)`;
  });
}

// Fixes the mechanical faults a chat model's JSON really has, in one pass:
// - a " inside a string that is not escaped ("the "best" option"): a quote is
//   taken as closing the string only when what follows it could follow a
//   string (, : } ] or the end);
// - raw line breaks and tabs inside a string;
// - a backslash that starts no JSON escape (LaTeX's \sqrt, \( x \));
// - a trailing comma before } or ];
// - curly quotes used as the JSON's own quote marks.
// ponytail: heuristic; a missing comma between two strings on separate lines
// reads as one string. Parse failure then still reports the original break.
export function repairJson(text: string): string {
  let out = "";
  let inString = false;
  let curly = false;
  for (let index = 0; index < text.length; index += 1) {
    let char = text[index];
    if (!inString) {
      curly = char === "\u201c";
      if (curly) char = '"';
      if (char === '"') inString = true;
      if (char === ",") {
        const next = text.slice(index + 1).match(/^\s*(\S)/)?.[1];
        if (next === "}" || next === "]") continue;
      }
      out += char;
      continue;
    }
    if (char === "\\") {
      const next = text[index + 1] ?? "";
      if (/["\\/bfnrtu]/.test(next) && !(next === "u" && !/^[0-9a-f]{4}$/i.test(text.slice(index + 2, index + 6)))) {
        out += char + next;
        index += 1;
      } else out += "\\\\";
      continue;
    }
    if (char === '"' || (curly && char === "\u201d")) {
      const after = text.slice(index + 1).match(/^\s*(\S|$)/)?.[1] ?? "";
      if (after === "" || /[,:}\]]/.test(after)) {
        inString = false;
        out += '"';
      } else out += char === '"' ? '\\"' : char;
      continue;
    }
    if (char === "\n") out += "\\n";
    else if (char === "\r") continue;
    else if (char === "\t") out += "\\t";
    else out += char;
  }
  return out;
}

export function parseImportedQuestions(pasted: string): QuestionImportOutcome {
  const refused = (problem: string): QuestionImportOutcome => ({ documentName: null, items: [], problems: [problem] });

  // The shared extractor finds an object. A model asked for an object sometimes
  // answers with just the list, which is unambiguous, so that is read first.
  const unfenced = (pasted.match(/```(?:json|JSON)?\s*([\s\S]*?)```/)?.[1] ?? pasted).trim();
  const json = unfenced.startsWith("[") ? unfenced : extractJsonBlock(pasted);
  if (!json) return refused("There is no JSON in what you pasted. Copy the model's whole answer, including the curly braces.");

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (error) {
    // Most broken answers are broken in one of a few mechanical ways; try those
    // before telling the admin, and report the original break if repair fails.
    try {
      parsed = JSON.parse(repairJson(json));
    } catch {
      return refused(describeBrokenJson(json, error instanceof Error ? error.message : ""));
    }
  }

  // A bare list is an obvious enough answer to accept.
  const root = Array.isArray(parsed) ? { questions: parsed } : parsed;
  if (!isRecord(root)) return refused("The pasted JSON must be an object with a list of questions.");

  // {"sections": [{"name": "QA", "questions": [...]}]}: questions grouped under
  // their section instead of carrying it. Flattened, each taking its section.
  const grouped = readList(root, "sections").filter(
    (section): section is Record<string, unknown> => isRecord(section) && Array.isArray(section.questions),
  );
  const entries =
    readList(root, "questions", "items", "data", "mcqs").length > 0 || grouped.length === 0
      ? readList(root, "questions", "items", "data", "mcqs")
      : grouped.flatMap((section) => {
          const name = readText(section, "name", "section", "title");
          return (section.questions as unknown[]).map((entry) =>
            isRecord(entry) && name && !readText(entry, "section", "sectionName", "section_name") ? { ...entry, section: name } : entry,
          );
        });
  if (entries.length === 0) return refused('No questions in the pasted JSON. The model should return a "questions" list.');

  const items: ImportedItem[] = [];
  const add = (item: Omit<ImportedItem, "position">) => items.push({ ...item, position: items.length });
  // Labels follow the paper's own numbering: it restarts per section and counts
  // every answerable question, DI sub-questions included (walkthrough 4b).
  const sectionCounts = new Map<string, number>();
  let overall = 0;
  const nextLabel = (section: string): string => {
    overall += 1;
    if (!section) return `Question ${overall}`;
    const key = sectionKey(section);
    const count = (sectionCounts.get(key) ?? 0) + 1;
    sectionCounts.set(key, count);
    return `${section}, Q${count} (${ordinal(overall)} overall)`;
  };

  entries.forEach((entry) => {
    const entrySection = isRecord(entry)
      ? normaliseSectionName(readText(entry, "section", "sectionName", "section_name", "area", "subject"))
      : "";
    if (!isRecord(entry)) {
      add({ parsed: null, problems: [`${nextLabel(entrySection)}: not a question object.`], raw: { value: entry } });
      return;
    }

    const typeWord = readText(entry, "type", "questionType", "question_type", "kind", "format");
    const isSet =
      (typeWord && typeWords[normaliseWord(typeWord)] === "set") ||
      (!typeWord &&
        ["questions", "subQuestions", "sub_questions", "children"].some((name) => Array.isArray(entry[name])) &&
        readText(entry, "passage", "stimulus", "data") !== "");

    if (!isSet) {
      const { parsed: question, problems } = readQuestion(entry, nextLabel(entrySection), null);
      add({ parsed: question, problems, raw: entry });
      return;
    }

    const set = readSet(entry, `${entrySection ? `${entrySection}, ` : ""}DI set before question ${overall + 1}`);
    const setPosition = items.length;
    // The set's own row carries the passage; its sub-questions are staged as
    // rows of their own, so each is reviewed and approved like any question.
    const setRaw = Object.fromEntries(
      Object.entries(entry).filter(([key]) => !["questions", "subQuestions", "sub_questions", "items", "children"].includes(key)),
    );
    add({ parsed: set.stimulus, problems: set.problems, raw: setRaw });

    set.children.forEach((child) => {
      const { parsed: question, problems } = readQuestion(child, nextLabel(set.stimulus?.sectionName || entrySection), {
        difficulty: set.stimulus?.difficulty ?? "",
        sectionName: set.stimulus?.sectionName ?? "",
        topic: set.stimulus?.topic ?? "",
      });
      add({
        parsed: question ? { ...question, parentPosition: setPosition } : null,
        problems,
        raw: child,
      });
    });
  });

  // Each section's stated minutes onto its questions, so the build step can
  // offer the paper's own timing (owner, 2026-10-19).
  const minutes = sectionMinutesByName(readList(root, "sections"));
  for (const item of items) {
    if (item.parsed) item.parsed.sectionMinutes = minutes.get(sectionKey(item.parsed.sectionName)) ?? null;
  }

  if (items.length > maxQuestionsPerImport) {
    return refused(
      `That is ${items.length} questions, and one import takes at most ${maxQuestionsPerImport}. Split the document and import it in parts.`,
    );
  }

  return {
    documentName: readText(root, "document", "documentName", "source", "title", "name") || null,
    items,
    problems: [],
  };
}
