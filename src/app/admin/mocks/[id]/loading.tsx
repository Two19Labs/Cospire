import { ShellSkeleton, SkeletonPanel } from "@/features/auth/components/shell-skeleton";
import styles from "@/features/question-bank/components/mock-settings.module.css";

export default function Loading() {
  return (
    <ShellSkeleton heading={null} role="admin" title="Edit mock">
      <div className="summary-card-grid">
        {Array.from({ length: 2 }, (_, index) => <SkeletonPanel key={index} lines={2} />)}
      </div>
      <div className={`${styles.grid} ${styles.wide}`}>
        {Array.from({ length: 6 }, (_, index) => <SkeletonPanel key={index} lines={3} />)}
      </div>
      <SkeletonPanel lines={3} />
    </ShellSkeleton>
  );
}
