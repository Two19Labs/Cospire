"use server";

import { revalidatePath } from "next/cache";

import type { ActionState } from "@/shared/ui/action-state";

import { requireRole } from "@/features/auth/guards";
import { appendCurriculumItem, parsePlacement, placementInOrg } from "@/features/curriculum/append-item";
import { normaliseTitle, parsePositiveId } from "@/features/curriculum/curriculum";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";

import { createUploadCredentials, fetchVideoInfo, isVdocipherId } from "../vdocipher";
import { videoMessages, type VideoMessage } from "../video";

function finish(message: VideoMessage): ActionState {
  revalidatePath(`/admin/videos`);
  return videoMessages[message].error ? { error: message } : { notice: message };
}

// Adds a video already in VdoCipher, by its id. Its length and status come
// from VdoCipher, never from the form; the title defaults to VdoCipher's.
// `videos_insert_admin` is the gate.
export async function addVideoAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  const admin = await requireRole("admin");
  const raw = formData.get("vdocipherId");
  const vdocipherId = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (!isVdocipherId(vdocipherId)) return finish("bad-id");

  let info;
  try {
    info = await fetchVideoInfo(vdocipherId);
  } catch {
    return finish("not-found");
  }

  const typed = formData.get("title");
  const title = normaliseTitle(typeof typed === "string" && typed.trim() ? typed : info.title);
  if (title === null) return finish("add-failed");

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.from("videos").insert({
    created_by: admin.id,
    duration_seconds: info.durationSeconds,
    org_id: admin.orgId,
    status: info.status,
    title,
    vdocipher_id: vdocipherId,
  });
  return finish(error ? "add-failed" : "added");
}

// Re-reads length and status from VdoCipher. The manual button and the page's
// automatic refresh both call this: one form field or several `videoId`s.
export async function refreshVideoAction(_state: ActionState | null, formData: FormData): Promise<ActionState> {
  await requireRole("admin");
  const videoIds = [
    ...new Set(
      formData
        .getAll("videoId")
        .map((raw) => parsePositiveId(typeof raw === "string" ? raw : null))
        .filter((id): id is number => id !== null),
    ),
  ].slice(0, 50);
  if (videoIds.length === 0) return finish("refresh-failed");

  const supabase = await createServerSupabaseClient();
  const { data: videos, error: readError } = await supabase
    .from("videos")
    .select("id, vdocipher_id")
    .in("id", videoIds);
  if (readError || !videos || videos.length === 0) return finish("refresh-failed");

  let refreshed = false;
  for (const video of videos) {
    let info;
    try {
      info = await fetchVideoInfo(video.vdocipher_id as string);
    } catch {
      continue;
    }

    // Counting rows: RLS filtering an update to nothing is not an error.
    const { data, error } = await supabase
      .from("videos")
      .update({ duration_seconds: info.durationSeconds, status: info.status })
      .eq("id", video.id as number)
      .select("id");
    if (!error && (data ?? []).length === 1) refreshed = true;
  }
  return finish(refreshed ? "refreshed" : "refresh-failed");
}

// Step one of an upload from the platform. VdoCipher issues a signed storage
// policy and a video id; the row is written now, as `pre_upload`, so a video
// whose upload is abandoned is visible rather than lost in VdoCipher. The
// browser then posts the file straight to VdoCipher's storage: no video byte
// passes through this server (manual §8). The policy is VdoCipher's own
// browser-upload design; it carries no API secret.
//
// Started from a programme's curriculum builder, it also carries a placement:
// the section is checked before VdoCipher is asked for anything, and once the
// library row exists the video goes to the end of that section.
export async function startVideoUploadAction(
  rawTitle: string,
  rawPlacement?: unknown,
): Promise<{ clientPayload: Record<string, string>; placed: boolean | null } | { error: string }> {
  const admin = await requireRole("admin");
  const title = normaliseTitle(rawTitle);
  if (title === null) return { error: "A title of up to 200 characters is required." };

  const placement = rawPlacement === undefined ? null : parsePlacement(rawPlacement);
  if (rawPlacement !== undefined && (placement === null || !(await placementInOrg(placement, admin.orgId)))) {
    return {
      error:
        placement !== null && "moduleId" in placement
          ? "That module could not be found in this organisation. Reload and try again."
          : "That section could not be found in this programme. Reload and try again.",
    };
  }

  let credentials;
  try {
    credentials = await createUploadCredentials(title);
  } catch {
    return { error: "VdoCipher could not start the upload. Check the API secret and try again." };
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from("videos")
    .insert({
      created_by: admin.id,
      org_id: admin.orgId,
      status: "pre_upload",
      title,
      vdocipher_id: credentials.videoId,
    })
    .select("id")
    .maybeSingle();
  if (error || !data) return { error: "The video could not be added to the library." };

  revalidatePath("/admin/videos");
  if (placement === null) return { clientPayload: credentials.clientPayload, placed: null };

  // The library row is written either way; a refused item leaves the video in
  // the library, and the builder says so.
  const placed = await appendCurriculumItem(admin, placement, { refId: data.id as number, type: "video" });
  if ("moduleId" in placement) revalidatePath(`/admin/modules/${placement.moduleId}`);
  else revalidatePath(`/admin/courses/${placement.courseId}`);
  return { clientPayload: credentials.clientPayload, placed };
}
