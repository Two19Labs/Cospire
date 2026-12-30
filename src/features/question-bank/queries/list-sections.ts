import "server-only";

import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import type { BankTopic } from "../topic-names";

export interface QuestionSection {
  id: number;
  name: string;
  questionCount: number;
  sortOrder: number;
}

// Sections are a short, admin-kept list -- a handful per organisation -- so it
// is capped rather than paginated. RLS scopes it to the caller's organisation.
const sectionLimit = 200;

export async function listSections({ withCounts = false } = {}): Promise<QuestionSection[]> {
  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .from("question_sections")
    .select("id, name, sort_order")
    .order("sort_order", { ascending: true })
    .order("id", { ascending: true })
    .limit(sectionLimit);

  if (error) throw new Error(`Unable to list sections: ${error.message}`);

  const sections: QuestionSection[] = (data ?? []).map((row) => ({
    id: Number(row.id),
    name: String(row.name),
    questionCount: 0,
    sortOrder: Number(row.sort_order),
  }));

  if (withCounts && sections.length > 0) {
    for (const row of await listBankTopics()) {
      const section = sections.find((entry) => entry.id === row.sectionId);
      if (section) section.questionCount += row.questions;
    }
  }

  return sections;
}

// The topic suggestions under the topic box. A facet rather than a listing, so
// capped, the same reasoning as the documents folder facet.
const topicFacetLimit = 1000;

export async function listTopics(): Promise<string[]> {
  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .from("questions")
    .select("topic")
    .order("topic", { ascending: true })
    .limit(topicFacetLimit);

  if (error) throw new Error(`Unable to list topics: ${error.message}`);

  return [...new Set((data ?? []).map((row) => String(row.topic)))];
}

// Every topic of every section with its number of questions, archived ones and
// a set's sub-questions included, and how many of them the bank's list shows. One grouped query; admins only, so anyone
// else gets an empty list.
export async function listBankTopics(): Promise<BankTopic[]> {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc("question_topic_counts").order("topic", { ascending: true });
  if (error) throw new Error(`Unable to count topics: ${error.message}`);
  return ((data ?? []) as Array<{ listed: number; questions: number; section_id: number; topic: string }>).map((row) => ({
    listed: Number(row.listed),
    questions: Number(row.questions),
    sectionId: Number(row.section_id),
    topic: String(row.topic),
  }));
}
