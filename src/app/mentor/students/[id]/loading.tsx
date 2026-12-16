import { ShellSkeleton, SkeletonPanel, SkeletonStats } from "@/features/auth/components/shell-skeleton";

// One student: their name is the heading, so it shimmers; then each ARS
// journey, the figures and their mock results.
export default function Loading() {
  return (
    <ShellSkeleton role="mentor">
      <SkeletonPanel lines={3} />
      <SkeletonStats />
      <SkeletonPanel lines={4} />
    </ShellSkeleton>
  );
}
