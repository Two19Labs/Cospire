// Pure request-parameter handling for the video library, kept out of the
// `server-only` query modules so a unit test can reach it.

export const videoFilters = ["all", "ready", "processing", "unused"] as const;

export type VideoFilter = (typeof videoFilters)[number];

export const videoFilterLabels: Record<VideoFilter, string> = {
  all: "All",
  processing: "Processing",
  ready: "Ready",
  unused: "Not used",
};

// Same neutralisation as the document and question searches: PostgREST reads
// commas, parentheses, backslashes and quotes as filter syntax, and `%` is an
// ilike wildcard.
export function sanitizeVideoSearch(raw: string): string {
  return raw
    .replace(/[,()\\"%]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

export function parseVideoFilter(raw: string | undefined): VideoFilter {
  return videoFilters.find((filter) => filter === raw) ?? "all";
}

export function parsePageNumber(raw: string | undefined): number {
  const parsed = Number.parseInt(raw ?? "1", 10);
  return Number.isFinite(parsed) && parsed > 1 ? parsed : 1;
}

export interface VideoFilters {
  filter: VideoFilter;
  page: number;
  search: string;
}

export function parseVideoFilters(params: {
  filter?: string;
  page?: string;
  q?: string;
}): VideoFilters {
  return {
    filter: parseVideoFilter(params.filter),
    page: parsePageNumber(params.page),
    search: sanitizeVideoSearch(params.q ?? ""),
  };
}

export function buildVideosHref({
  filter = "all",
  page = 1,
  search = "",
}: Partial<VideoFilters> = {}): string {
  const params = new URLSearchParams();
  if (search) params.set("q", search);
  if (filter !== "all") params.set("filter", filter);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/admin/videos?${query}` : "/admin/videos";
}
