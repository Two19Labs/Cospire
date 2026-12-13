import { ShellSkeleton, SkeletonList, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

// The mocks a student has been granted: one card of rows.
export default function Loading() {
  return (
    <ShellSkeleton role="student" title="Mock tests">
      <SkeletonPanel title={false}>
        <SkeletonList items={4} />
      </SkeletonPanel>
    </ShellSkeleton>
  );
}
