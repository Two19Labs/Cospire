import "server-only";

import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import type { CurriculumItemType } from "../curriculum";

export interface CurriculumItem {
  body: string | null;
  id: number;
  refId: number | null;
  sectionId: number;
  sortOrder: number;
  // A test item's mock status ('draft' or 'published'); null for other types.
  status?: string | null;
  // The referenced document's or mock's title, or the text item's own.
  title: string;
  type: CurriculumItemType;
}

export interface CurriculumSection {
  id: number;
  // 'subject' or 'mocks' (shared modules: a programme's single full-mocks section).
  kind: string;
  items: CurriculumItem[];
  sortOrder: number;
  title: string;
}

interface ItemRow {
  body: string | null;
  id: number;
  ref_id: number | null;
  section_id: number;
  sort_order: number;
  title: string | null;
  type: CurriculumItemType;
}

type Client = Awaited<ReturnType<typeof createServerSupabaseClient>>;

// The title of each document, mock and video the items point at, keyed
// `type:refId`. Shared with the module page, whose items are the same rows.
export async function loadItemTitles(
  supabase: Client,
  rows: { ref_id: number | null; type: CurriculumItemType }[],
): Promise<Map<string, string>> {
  const refIds = (type: CurriculumItemType) =>
    rows.filter((row) => row.type === type && row.ref_id !== null).map((row) => row.ref_id as number);

  const titles = new Map<string, string>();
  const documentIds = refIds("document");
  const mockIds = refIds("test");
  const videoIds = refIds("video");

  // The title lookups depend only on the items, not on each other.
  const [documents, mocks, videos] = await Promise.all([
    documentIds.length > 0 ? supabase.from("documents").select("id, title").in("id", documentIds) : null,
    mockIds.length > 0 ? supabase.from("mocks").select("id, title, status").in("id", mockIds) : null,
    videoIds.length > 0 ? supabase.from("videos").select("id, title").in("id", videoIds) : null,
  ]);
  if (documents?.error) throw new Error(`Unable to load document titles: ${documents.error.message}`);
  if (mocks?.error) throw new Error(`Unable to load mock titles: ${mocks.error.message}`);
  if (videos?.error) throw new Error(`Unable to load video titles: ${videos.error.message}`);
  for (const row of documents?.data ?? []) titles.set(`document:${row.id}`, row.title as string);
  for (const row of mocks?.data ?? []) {
    titles.set(`test:${row.id}`, row.title as string);
    // Alongside the title, under its own key, for the admin course page's Published pill.
    titles.set(`test-status:${row.id}`, row.status as string);
  }
  for (const row of videos?.data ?? []) titles.set(`video:${row.id}`, row.title as string);
  return titles;
}

// One programme's curriculum, in order. Serves the admin builder and the
// student page alike: `sections_select_authorized` and
// `curriculum_items_select_authorized` decide what each caller sees, and the
// document and mock titles come back only where the caller may read the row
// (for a student, through the programme cascade).
export async function getCurriculum(courseId: number): Promise<CurriculumSection[]> {
  const supabase = await createServerSupabaseClient();

  // Sections and their items in one round trip: PostgREST embeds the items
  // through their foreign key, and RLS still applies to both tables. Measured
  // 2026-10-09, the four queries this replaced ran one after another and were
  // most of a programme page's half second.
  const { data: sections, error } = await supabase
    .from("sections")
    .select("id, title, kind, sort_order, curriculum_items(id, section_id, type, ref_id, title, body, sort_order)")
    .eq("course_id", courseId)
    .order("sort_order")
    .order("id")
    .order("sort_order", { referencedTable: "curriculum_items" })
    .order("id", { referencedTable: "curriculum_items" })
    .limit(200)
    .limit(2000, { referencedTable: "curriculum_items" });
  if (error) throw new Error(`Unable to load the curriculum: ${error.message}`);
  if (!sections || sections.length === 0) return [];

  const rows = sections.flatMap((section) => (section.curriculum_items ?? []) as ItemRow[]);
  const titles = await loadItemTitles(supabase, rows);

  return sections.map((section) => ({
    id: section.id as number,
    kind: section.kind as string,
    items: ((section.curriculum_items ?? []) as ItemRow[]).map((row) => ({
      body: row.body,
      id: row.id,
      refId: row.ref_id,
      sectionId: row.section_id,
      sortOrder: row.sort_order,
      status: row.type === "test" ? (titles.get(`test-status:${row.ref_id}`) ?? null) : null,
      title: row.title ?? titles.get(`${row.type}:${row.ref_id}`) ?? "Unavailable",
      type: row.type,
    })),
    sortOrder: section.sort_order as number,
    title: section.title as string,
  }));
}
