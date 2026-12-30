import type { ReactNode } from "react";

import { Icon, type IconName } from "@/features/auth/components/icon";
import type { Profile } from "@/features/auth/types";
import { RateClass } from "@/features/class-ratings/components/rate-class";
import { getMyClassRating } from "@/features/class-ratings/queries/class-ratings";
import { DocumentFullscreenButton, DocumentViewer } from "@/features/documents/components/document-viewer";
import { getDocumentView } from "@/features/documents/queries/get-document-view";
import { VideoPlayer } from "@/features/video/components/video-player";
import { getResumePosition, getVideoPlayback } from "@/features/video/queries/get-video-playback";

import { itemTypeLabels, type CurriculumItemType } from "../curriculum";
import type { SubjectItem } from "../queries/student-programmes";

import { ClassMaterials, WatchClassLink } from "./class-materials";
import type { SubjectClass } from "./subject-class";
import styles from "./subject-player.module.css";
import { TestItemPane } from "./test-item-pane";

const typeIcon: Record<CurriculumItemType, IconName> = {
  document: "file",
  test: "test",
  text: "read",
  video: "video",
};

const documentViewerId = "subject-document-viewer";

function PaneFrame({
  actions,
  children,
  done,
  item,
}: {
  actions?: ReactNode;
  children: ReactNode;
  done: boolean;
  item: SubjectItem;
}) {
  return (
    <article className={styles.itemCard}>
      <header className={styles.itemHead}>
        <div>
          <p className={styles.itemMeta}>
            <Icon name={typeIcon[item.type]} />
            {itemTypeLabels[item.type]}
          </p>
          <h2 className={styles.paneTitle}>{item.title}</h2>
        </div>
        <div className={styles.itemActions}>
          {done ? (
            <span className="pill moss">
              <Icon name="check" /> Done
            </span>
          ) : null}
          {actions}
        </div>
      </header>
      {children}
    </article>
  );
}

// The right pane of the subject study screen: the selected item drawn with the
// existing item views (VdoCipher player, protected document viewer, reading
// prose, or the test seam).
export async function SubjectItemPane({
  classItems,
  complete,
  courseId,
  done,
  item,
  profile,
  subjectId,
  testError,
}: {
  classItems: SubjectClass | null;
  complete: Set<number>;
  courseId: number;
  done: boolean;
  item: SubjectItem;
  profile: Profile;
  subjectId: number;
  testError?: string;
}) {
  if (item.type === "test") {
    return (
      <TestItemPane
        courseId={courseId}
        done={done}
        item={item}
        recording={classItems?.recording ?? null}
        subjectId={subjectId}
        testError={testError}
      />
    );
  }

  if (item.type === "video") {
    const [playback, resumeAt, myRating] = await Promise.all([
      item.refId === null ? null : getVideoPlayback({ videoId: item.refId, viewer: profile }),
      getResumePosition(courseId, item.id),
      getMyClassRating(courseId, item.id),
    ]);
    return (
      <PaneFrame done={done} item={item}>
        {playback ? (
          <div className="vplayer">
            <VideoPlayer progress={{ courseId, itemId: item.id, resumeAt }} view={playback} />
          </div>
        ) : (
          <p className="muted">This video is not available right now.</p>
        )}
        {playback ? <RateClass ask={myRating.ask} courseId={courseId} itemId={item.id} key={item.id} rating={myRating.rating} /> : null}
        {classItems ? (
          <ClassMaterials
            complete={complete}
            courseId={courseId}
            files={classItems.files}
            practice={classItems.practice}
            subjectId={subjectId}
          />
        ) : null}
      </PaneFrame>
    );
  }

  if (item.type === "document") {
    const view =
      item.refId === null
        ? null
        : await getDocumentView({ documentId: item.refId, viewer: profile });
    return (
      <PaneFrame
        actions={
          <>
            <WatchClassLink
              courseId={courseId}
              recording={classItems?.recording}
              subjectId={subjectId}
            />
            {view ? (
              <DocumentFullscreenButton
                className="button button--compact button--secondary"
                targetId={documentViewerId}
              />
            ) : null}
          </>
        }
        done={done}
        item={item}
      >
        {view ? (
          <div className={styles.docWrap}>
            <DocumentViewer
              fileUrl={view.fileUrl}
              rootId={documentViewerId}
              showToolbar={false}
              watermark={view.watermark}
            />
          </div>
        ) : (
          <p className="muted">This document is not available right now.</p>
        )}
      </PaneFrame>
    );
  }

  const paragraphs = (item.body ?? "").split(/\n{2,}/).filter((part) => part.trim().length > 0);
  return (
    <PaneFrame
      actions={
        <WatchClassLink
          courseId={courseId}
          recording={classItems?.recording}
          subjectId={subjectId}
        />
      }
      done={done}
      item={item}
    >
      {paragraphs.length === 0 ? (
        <p className="muted">This reading has no text yet.</p>
      ) : (
        <div className="prose">
          {paragraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>
      )}
    </PaneFrame>
  );
}
