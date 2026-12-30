import { ShellSkeleton, SkeletonPanel, SkeletonTable } from "@/features/auth/components/shell-skeleton";
import { ratingsTitle } from "@/features/class-ratings/components/ratings-screen";

// Class ratings: one table.
export default function Loading() {
  return (
    <ShellSkeleton description={false} role="mentor" title={ratingsTitle}>
      <SkeletonPanel title={false}>
        <SkeletonTable columns={5} rows={6} />
      </SkeletonPanel>
    </ShellSkeleton>
  );
}
