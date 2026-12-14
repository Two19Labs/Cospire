import { ShellSkeleton, SkeletonPanel, SkeletonStats, SkeletonTable } from "@/features/auth/components/shell-skeleton";

// The student's own analytics: three headline figures, the score trend beside
// the section rings, then the topics and every test as lists.
export default function Loading() {
  return (
    <ShellSkeleton description={false} role="student" title="Analytics">
      <SkeletonStats items={3} />
      <SkeletonPanel lines={6} />
      <SkeletonPanel><SkeletonTable columns={3} rows={3} /></SkeletonPanel>
      <SkeletonPanel><SkeletonTable columns={3} rows={4} /></SkeletonPanel>
    </ShellSkeleton>
  );
}
