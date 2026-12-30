// Keeping one list of section and topic names: the closest name the bank already
// has, what a merge will do, and an import's topics that are new. Pure.

import { normaliseSectionName } from "./import-spec";
import { nameKey, usesBankCopy, type PaperData, type PaperItem } from "./paper-import";

export interface BankTopic {
  // How many the bank's list shows: not archived, a set once.
  listed: number;
  questions: number;
  sectionId: number;
  topic: string;
}

// The words of a name, ignoring capitals, plurals, punctuation and anything in
// brackets: "Pie Chart (DI)" and "pie charts" are the same two words.
function words(name: string): string[] {
  const bare = name.replace(/\([^)]*\)|\[[^\]]*\]/g, " ").trim() || name;
  return (bare.toLowerCase().replace(/&/g, " and ").match(/[\p{L}\p{N}]+/gu) ?? []).map((word) =>
    word.length > 3 && word.endsWith("ies") ? `${word.slice(0, -3)}y` : word.length > 2 && /[^s]s$/.test(word) ? word.slice(0, -1) : word,
  );
}

// Whether two spellings are at most one letter added, dropped or changed apart.
function oneLetterApart(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let at = 0;
  while (at < a.length && a[at] === b[at]) at += 1;
  return [
    [1, 1],
    [1, 0],
    [0, 1],
  ].some(([skipA, skipB]) => a.slice(at + skipA) === b.slice(at + skipB));
}

// The existing name a new one most likely meant, or null. Same words first, then
// a one-letter slip, then every word of one inside the other.
export function closestName(name: string, existing: string[]): string | null {
  const wanted = words(name);
  const key = wanted.join(" ");
  if (!key) return null;
  const long = normaliseSectionName(name).toLowerCase();
  const candidates = existing.map((entry) => ({ entry, parts: words(entry) }));
  const found =
    candidates.find(({ entry, parts }) => parts.join(" ") === key || normaliseSectionName(entry).toLowerCase() === long) ??
    candidates.find(({ parts }) => key.length >= 5 && oneLetterApart(parts.join(" "), key)) ??
    candidates.find(({ parts }) => {
      const [short, full] = parts.length < wanted.length ? [parts, wanted] : [wanted, parts];
      return short.length > 0 && short.every((word) => full.includes(word));
    });
  return found?.entry ?? null;
}

// "Pie chart (5) and Pie charts (20) become Pie charts (25)". A topic already
// holding the kept name counts too, ticked or not.
export function mergeSentence(
  topics: Array<{ questions: number; topic: string }>,
  ticked: string[],
  into: string,
  show: (name: string) => string = (name) => name,
): string {
  const kept = into.trim().replace(/\s+/g, " ");
  const parts = topics.filter((entry) => ticked.includes(entry.topic) || entry.topic === kept);
  const total = parts.reduce((sum, entry) => sum + entry.questions, 0);
  const named = parts.map((entry) => `${show(entry.topic)} (${entry.questions})`);
  const list = named.length > 1 ? `${named.slice(0, -1).join(", ")} and ${named.at(-1)}` : named.join("");
  return `${list} ${parts.length === 1 ? "becomes" : "become"} ${kept ? show(kept) : "…"} (${total})`;
}

// The import's questions whose topic will be saved: not left out, not replaced
// by the bank's own copy.
function savesTopic(data: PaperData, item: PaperItem): boolean {
  return item.parsed !== null && item.status === "pending_review" && !item.skipped && item.parsed.duplicate?.kind !== "repeat" && !usesBankCopy(data, item);
}

const topicOf = (item: PaperItem) => item.parsed?.topic.trim().replace(/\s+/g, " ") ?? "";

// The section a question will be saved in: a sub-question goes with its set.
function sectionOf(data: PaperData, item: PaperItem): string {
  const parent = data.items.find((entry) => entry.position === item.parsed?.parentPosition);
  return (parent?.parsed ?? item.parsed)?.sectionName.trim() ?? "";
}

const topicKey = (data: PaperData, item: PaperItem) => `${nameKey(sectionOf(data, item))}\n${topicOf(item)}`;

export interface NewTopic {
  closest: string | null;
  // The bank's topics in that section.
  existing: string[];
  key: string;
  // Questions a student answers; 0 when only a set's passage has the topic.
  questions: number;
  section: string;
  topic: string;
}

// Each topic this import would add to the bank, once per section.
export function newTopics(data: PaperData): NewTopic[] {
  const bank = data.bankTopics;
  if (!bank) return [];
  const found = new Map<string, NewTopic>();
  for (const item of data.items) {
    if (!savesTopic(data, item)) continue;
    const section = sectionOf(data, item);
    const topic = topicOf(item);
    if (!topic) continue;
    const sectionId = data.sections.find((entry) => nameKey(entry.name) === nameKey(section))?.id;
    const existing = bank.filter((entry) => entry.sectionId === sectionId).map((entry) => entry.topic);
    if (existing.includes(topic)) continue;
    const key = topicKey(data, item);
    if (data.keptTopics?.includes(key)) continue;
    const entry = found.get(key) ?? { closest: closestName(topic, existing), existing, key, questions: 0, section, topic };
    if (item.parsed!.type !== "di_stimulus") entry.questions += 1;
    found.set(key, entry);
  }
  return [...found.values()];
}

// Gives every question behind one of `newTopics` another topic. Those left out
// or replaced by the bank's copy too, so that undoing that keeps the choice.
export function withTopic(data: PaperData, target: NewTopic, topic: string): PaperData {
  const items = data.items.map((item) =>
    item.parsed && item.status === "pending_review" && topicKey(data, item) === target.key
      ? { ...item, parsed: { ...item.parsed, topic } }
      : item,
  );
  return { ...data, items };
}
