import { ShellSkeleton, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

// One submission as a single card: who and which round, then the answers.
export default function Loading() {
  return (
    <ShellSkeleton role="mentor">
      <SkeletonPanel lines={5} />
    </ShellSkeleton>
  );
}
