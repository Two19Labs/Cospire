import { ShellSkeleton, SkeletonList, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

// The student's home: the greeting (it carries their name, so it shimmers),
// then the courses panel and the two blocks under it. Same panels as the page,
// so nothing moves when it arrives.
export default function Loading() {
  return (
    <ShellSkeleton heading={null} role="student" title="Home">
      <SkeletonPanel>
        <SkeletonList items={2} />
      </SkeletonPanel>
      <SkeletonPanel lines={2} />
      <SkeletonPanel lines={2} />
    </ShellSkeleton>
  );
}
