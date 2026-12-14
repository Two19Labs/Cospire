import { ShellSkeleton, Skeleton, SkeletonForm, SkeletonPanel, SkeletonStats } from "@/features/auth/components/shell-skeleton";

// The step bar, the four counts, then the question cards.
export default function Loading() {
  return (
    <ShellSkeleton description={false} role="admin" title="Import a paper">
      <Skeleton className="skeleton--small" width="22rem" />
      <SkeletonStats items={4} />
      <SkeletonPanel lines={3} />
      <SkeletonPanel>
        <SkeletonForm fields={4} />
      </SkeletonPanel>
    </ShellSkeleton>
  );
}
