import { ShellSkeleton, SkeletonList, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

// The mocks a student has been granted: one card of rows. The heading stands
// alone (v9 hides a subtitle that ends in a full stop), so no lede is drawn.
export default function Loading() {
  return (
    <ShellSkeleton description={false} role="student" title="Mock tests">
      <SkeletonPanel title={false}>
        <SkeletonList items={4} />
      </SkeletonPanel>
    </ShellSkeleton>
  );
}
