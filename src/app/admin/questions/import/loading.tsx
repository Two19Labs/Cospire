import { ShellSkeleton, Skeleton, SkeletonLines, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

// The shape of this screen: the three-step bar, the one step showing in its
// card, and the list of earlier imports underneath.
export default function Loading() {
  return (
    <ShellSkeleton description={false} role="admin" title="Import a paper">
      <Skeleton className="skeleton--small" width="22rem" />
      <SkeletonPanel title={false}>
        <SkeletonLines count={3} />
      </SkeletonPanel>
      <SkeletonPanel lines={3} />
    </ShellSkeleton>
  );
}
