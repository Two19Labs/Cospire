import { ShellSkeleton, Skeleton, SkeletonList, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

// The documents a student has been granted: the search field, then a group head
// over a card of rows, twice over.
export default function Loading() {
  return (
    <ShellSkeleton description={false} role="student" title="Documents">
      <SkeletonPanel title={false}>
        <Skeleton className="skeleton--input" width="23.75rem" />
      </SkeletonPanel>
      <SkeletonPanel>
        <SkeletonList items={2} />
      </SkeletonPanel>
      <SkeletonPanel>
        <SkeletonList items={1} />
      </SkeletonPanel>
    </ShellSkeleton>
  );
}
