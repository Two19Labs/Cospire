import type { Metadata } from "next";

import { requireRole } from "@/features/auth/guards";
import { VideosScreen } from "@/features/video/components/videos-screen";
import { parseVideoFilters } from "@/features/video/list-params";
import { listVideoUsage } from "@/features/video/queries/list-video-usage";
import { listVideos } from "@/features/video/queries/list-videos";
import { parseVideoMessage, type VideoMessage } from "@/features/video/video";
import { firstParam } from "@/shared/ui";

export const metadata: Metadata = { title: "Videos" };

// A refused add re-opens the drawer it came from; the page renders the reason.
const addErrors = new Set<VideoMessage>(["add-failed", "bad-id", "not-found"]);

export default async function AdminVideosPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("admin");
  const params = await searchParams;
  const filters = parseVideoFilters({
    filter: firstParam(params.filter),
    page: firstParam(params.page),
    q: firstParam(params.q),
  });
  const message = parseVideoMessage(params.notice);
  const view = firstParam(params.view);
  const panel =
    firstParam(params.panel) ??
    (view === "upload" ? "upload-video" : view === "add" ? "add-video" : undefined) ??
    (message && addErrors.has(message) ? "add-video" : undefined);
  const videos = await listVideos(filters);
  const usage = await listVideoUsage(videos.rows.map((row) => row.id));

  return (
    <VideosScreen
      filters={filters}
      message={message}
      panel={panel}
      profile={profile}
      usage={usage}
      videos={videos}
    />
  );
}
