import {
  ShellSkeleton,
  SkeletonPanel,
  SkeletonTable,
} from "@/features/auth/components/shell-skeleton";
import styles from "@/features/documents/components/document-detail.module.css";

// A document's own page. No title: it is the document's name. The details card,
// then the preview beside the access list.
export default function Loading() {
  return (
    <ShellSkeleton role="admin">
      <SkeletonPanel lines={1} />
      <div className={styles.columns}>
        <SkeletonPanel lines={10} />
        <SkeletonPanel>
          <SkeletonTable columns={2} rows={4} />
        </SkeletonPanel>
      </div>
    </ShellSkeleton>
  );
}
