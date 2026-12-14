import { activityHeading, activityTitle } from "@/features/admin/components/activity-screen";
import { ShellSkeleton, SkeletonPanel, SkeletonTable } from "@/features/auth/components/shell-skeleton";

// The flag note over the log of sign-ins.
export default function Loading() {
  return (
    <ShellSkeleton description={false} heading={activityHeading} role="admin" title={activityTitle}>
      <SkeletonPanel lines={1} title={false} />
      <SkeletonPanel title={false}>
        <SkeletonTable columns={4} rows={8} />
      </SkeletonPanel>
    </ShellSkeleton>
  );
}
