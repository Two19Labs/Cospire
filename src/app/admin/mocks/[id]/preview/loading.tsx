import { Skeleton, SkeletonPanel } from "@/features/auth/components/shell-skeleton";
import styles from "@/features/question-bank/components/mock-editor.module.css";

export default function Loading() {
  return (
    <main aria-busy="true" className={styles.preview}>
      <span className="visually-hidden" role="status">Loading</span>
      <header className="panel__header">
        <div>
          <p className="muted">Student preview</p>
          <Skeleton className="skeleton--heading" width="18rem" />
        </div>
      </header>
      <SkeletonPanel lines={6} />
    </main>
  );
}
