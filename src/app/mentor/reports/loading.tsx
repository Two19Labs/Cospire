import { ShellSkeleton, SkeletonList, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

// Readiness reports: the filter, then the list.
export default function Loading() {
  return (
    <ShellSkeleton description={false} role="mentor" title="Readiness reports">
      <SkeletonPanel title={false}>
        <SkeletonList items={5} />
      </SkeletonPanel>
    </ShellSkeleton>
  );
}
