import { ShellSkeleton, Skeleton, SkeletonPanel, SkeletonTable } from "@/features/auth/components/shell-skeleton";
import { analyticsTitle } from "@/features/admin/components/analytics-screen";

// The two v9 tabs, then the mocks table they switch between.
export default function Loading() {
  return (
    <ShellSkeleton description={false} role="admin" title={analyticsTitle}>
      <div aria-hidden="true" className="tabs tabs--instant admin-analytics__tabs-skeleton">
        <Skeleton className="skeleton--small" width="5.5rem" />
        <Skeleton className="skeleton--small" width="6.5rem" />
      </div>
      <SkeletonPanel title={false}>
        <SkeletonTable columns={4} rows={8} />
      </SkeletonPanel>
    </ShellSkeleton>
  );
}
