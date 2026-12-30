import { ShellSkeleton, SkeletonPanel } from "@/features/auth/components/shell-skeleton";
import styles from "@/features/curriculum/components/student-programme.module.css";

// The course's subject blocks (no title: it is the course's name, still
// loading), two by two on a laptop and one per row on a phone.
export default function Loading() {
  return (
    <ShellSkeleton description={false} heading={null} role="student">
      <div className={styles.blocks}>
        {Array.from({ length: 4 }, (_, index) => (
          <SkeletonPanel key={index} lines={5} />
        ))}
      </div>
    </ShellSkeleton>
  );
}
