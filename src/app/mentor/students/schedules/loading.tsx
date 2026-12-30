import { ShellSkeleton, SkeletonPanel } from "@/features/auth/components/shell-skeleton";
import { schedulesTitle } from "@/features/schedules/components/mentor-schedules-screen";

// Schedules: one card per course.
export default function Loading() {
  return (
    <ShellSkeleton description={false} role="mentor" title={schedulesTitle}>
      <SkeletonPanel />
      <SkeletonPanel />
    </ShellSkeleton>
  );
}
