import { ShellSkeleton, SkeletonList, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

// The documents a student has been granted: a group head over a card of rows.
export default function Loading() {
  return (
    <ShellSkeleton role="student" title="Documents">
      <SkeletonPanel title={false}>
        <SkeletonList items={3} />
      </SkeletonPanel>
    </ShellSkeleton>
  );
}
