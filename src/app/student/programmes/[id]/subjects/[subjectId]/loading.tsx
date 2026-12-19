import {
  ShellSkeleton,
  SkeletonPanel,
} from "@/features/auth/components/shell-skeleton";
import styles from "@/features/curriculum/student/subject-player.module.css";

// A subject study screen: no title (the subject's name, still loading), with
// the outline sidebar on the left and the item pane on the right.
export default function Loading() {
  return (
    <ShellSkeleton description={false} heading={null} role="student">
      <div className={styles.layout}>
        <div className={styles.sidebar}>
          <SkeletonPanel lines={7} title={false} />
        </div>
        <div className={styles.pane}>
          <SkeletonPanel lines={5} />
        </div>
      </div>
    </ShellSkeleton>
  );
}
