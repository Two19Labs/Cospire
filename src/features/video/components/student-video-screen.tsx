import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { ItemCrumbs } from "@/features/curriculum/components/student-programme";
import { ItemOutline, NextItemButton, type OutlineItem } from "@/features/student/components/item-outline";

import type { VideoPlayback } from "../queries/get-video-playback";
import { VideoPlayer } from "./video-player";

// A video (v9 "s-video"): breadcrumbs, the player in a dark frame, "Watched" or
// the next item, and the module's outline beside it. Watching is recorded by
// the player itself (tracked-video-frame), not by anything drawn here.
export function StudentVideoScreen({
  complete,
  courseId,
  moduleId,
  moduleTitle,
  outline,
  profile,
  programmeTitle,
  progress,
  view,
}: {
  complete: Set<number>;
  courseId: number;
  moduleId: number | null;
  moduleTitle: string | null;
  outline: OutlineItem[];
  profile: Profile;
  programmeTitle: string;
  progress: { courseId: number; itemId: number; resumeAt: number };
  view: VideoPlayback;
}) {
  const watched = complete.has(progress.itemId);
  return (
    <RoleShell
      description={
        <span className="meta">
          <span>
            <Icon name="play" />
            Video
          </span>
          {watched ? (
            <span>
              <Icon name="check" />
              Watched
            </span>
          ) : null}
        </span>
      }
      eyebrow={<ItemCrumbs courseId={courseId} moduleId={moduleId} moduleTitle={moduleTitle} programmeTitle={programmeTitle} />}
      profile={profile}
      title={view.title}
    >
      <div className="side">
        <div>
          <div className="vplayer">
            <VideoPlayer progress={progress} view={view} />
          </div>
          <div className="item-foot item-foot--bare">
            {watched ? (
              <span className="pill moss">
                <Icon name="check" /> Watched
              </span>
            ) : null}
            <NextItemButton courseId={courseId} currentId={progress.itemId} items={outline} moduleId={moduleId} />
          </div>
        </div>
        <ItemOutline complete={complete} courseId={courseId} currentId={progress.itemId} heading={moduleTitle ?? programmeTitle} items={outline} moduleId={moduleId} />
      </div>
    </RoleShell>
  );
}
