import { ShellSkeleton, SkeletonPanel, SkeletonTable } from "@/features/auth/components/shell-skeleton";
import { practiceProgressTitle } from "@/features/test-engine/components/practice-progress-screen";

// Practice progress: one row per practice set.
export default function Loading() {
  return (
    <ShellSkeleton description={false} role="mentor" title={practiceProgressTitle}>
      <SkeletonPanel title={false}>
        <SkeletonTable columns={2} rows={6} />
      </SkeletonPanel>
    </ShellSkeleton>
  );
}
