import { ShellSkeleton, SkeletonCards } from "@/features/auth/components/shell-skeleton";

// The student's programme list: a grid of programme cards with progress.
export default function Loading() {
  return (
    <ShellSkeleton description={false} role="student" title="My Courses">
      <SkeletonCards items={2} />
    </ShellSkeleton>
  );
}
