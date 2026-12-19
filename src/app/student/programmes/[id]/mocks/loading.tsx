import {
  ShellSkeleton,
  SkeletonList,
  SkeletonPanel,
} from "@/features/auth/components/shell-skeleton";

// The course's Full mocks list: fixed title, then the list of mock rows.
export default function Loading() {
  return (
    <ShellSkeleton description={false} role="student" title="Full mocks">
      <SkeletonPanel>
        <SkeletonList items={4} />
      </SkeletonPanel>
    </ShellSkeleton>
  );
}
