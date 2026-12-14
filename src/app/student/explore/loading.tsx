import { ShellSkeleton, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

export default function Loading() {
  return (
    <ShellSkeleton description={false} role="student" title="Explore Courses">
      <SkeletonPanel lines={1} title={false} />
    </ShellSkeleton>
  );
}
