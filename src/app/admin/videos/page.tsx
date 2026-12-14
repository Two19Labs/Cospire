import type { Metadata } from "next";

import { requireRole } from "@/features/auth/guards";
import { parsePageNumber } from "@/features/documents/list-params";
import { VideosScreen } from "@/features/video/components/videos-screen";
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
  const page = parsePageNumber(firstParam(params.page));
  const message = parseVideoMessage(params.notice);
  const view = firstParam(params.view);
  const panel =
    firstParam(params.panel) ??
    (view === "upload" ? "upload-video" : view === "add" ? "add-video" : undefined) ??
    (message && addErrors.has(message) ? "add-video" : undefined);

  return (
    <VideosScreen
      message={message}
      panel={panel}
      profile={profile}
      videos={await listVideos(page)}
    />
  );
}
