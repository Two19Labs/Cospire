import "server-only";

import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { sanitizeVideoSearch, type VideoFilters } from "../list-params";
import type { VideoStatus } from "../vdocipher";
import { parseVideoIdRef, videosPageSize } from "../video";

export interface VideoRow {
  createdAt: string;
  durationSeconds: number | null;
  id: number;
  status: VideoStatus;
  title: string;
  vdocipherId: string;
}

export interface VideoPage {
  page: number;
  pageCount: number;
  rows: VideoRow[];
  total: number;
}

// Newest first, a page at a time (manual §8). No organisation filter:
// `videos_select_authorized` scopes an admin to their own organisation.
export async function listVideos(filters: VideoFilters): Promise<VideoPage> {
  const supabase = await createServerSupabaseClient();
  const term = sanitizeVideoSearch(filters.search);
  const from = (filters.page - 1) * videosPageSize;

  let query = supabase
    .from("videos")
    .select("id, vdocipher_id, title, duration_seconds, status, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, from + videosPageSize - 1);

  if (term) {
    const searchedId = parseVideoIdRef(term);
    // An ID search looks up that ID and still matches titles, so "36" finds
    // both video 36 and a title that contains 36.
    if (searchedId !== null) query = query.or(`id.eq.${searchedId},title.ilike.%${term}%`);
    else query = query.ilike("title", `%${term}%`);
  }

  if (filters.filter === "ready") query = query.eq("status", "ready");
  else if (filters.filter === "processing") query = query.neq("status", "ready");
  else if (filters.filter === "unused") {
    // ponytail: PostgREST returns 1,000 rows at most, so past 1,000 placed videos this
    // needs a database function. The library has tens.
    const { data: usedRows, error: usedError } = await supabase
      .from("curriculum_items")
      .select("ref_id")
      .eq("type", "video")
      .not("ref_id", "is", null)
      .limit(10000);
    if (usedError) throw new Error(`Unable to list videos: ${usedError.message}`);
    const usedIds = [
      ...new Set(
        (usedRows ?? []).flatMap((row) => (typeof row.ref_id === "number" ? [row.ref_id] : [])),
      ),
    ];
    if (usedIds.length > 0) query = query.not("id", "in", `(${usedIds.join(",")})`);
  }

  const { count, data, error } = await query;
  if (error) throw new Error(`Unable to list videos: ${error.message}`);

  const total = count ?? 0;
  return {
    page: Math.min(filters.page, Math.max(1, Math.ceil(total / videosPageSize))),
    pageCount: Math.max(1, Math.ceil(total / videosPageSize)),
    rows: (data ?? []).map((row) => ({
      createdAt: row.created_at as string,
      durationSeconds: row.duration_seconds as number | null,
      id: row.id as number,
      status: row.status as VideoStatus,
      title: row.title as string,
      vdocipherId: row.vdocipher_id as string,
    })),
    total,
  };
}
