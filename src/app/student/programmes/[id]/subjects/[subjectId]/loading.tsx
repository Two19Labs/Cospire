import {
  ShellSkeleton,
  Skeleton,
  SkeletonPanel,
} from "@/features/auth/components/shell-skeleton";
import { StudyLayout } from "@/features/curriculum/student/study-layout";
import styles from "@/features/curriculum/student/subject-player.module.css";

// A subject study screen: no title (the subject's name, still loading), with
// the lesson (a 16:9 block) first in the DOM and the outline on the left.
export default function Loading() {
  return (
    <ShellSkeleton description={false} heading={null} role="student">
      <StudyLayout>
        <div className={styles.pane}>
          <div aria-hidden="true" className={styles.itemCard}>
            <Skeleton className="skeleton--title" width="34%" />
            <div className="vplayer" />
          </div>
        </div>
        <div className={styles.sidebar}>
          <SkeletonPanel lines={7} title={false} />
        </div>
      </StudyLayout>
    </ShellSkeleton>
  );
}
