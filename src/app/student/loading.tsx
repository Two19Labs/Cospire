import { ShellSkeleton, Skeleton, SkeletonList, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

// The student's home: the greeting (it carries their name, so it shimmers),
// the next-step card, then the courses panel and the two blocks under it. Same
// panels as the page, so nothing moves when it arrives.
export default function Loading() {
  return (
    <ShellSkeleton description={false} heading={null} role="student" title="Home">
      <div aria-hidden="true" className="card flush">
        <div className="row">
          <Skeleton width="48%" />
        </div>
      </div>
      <SkeletonPanel>
        <SkeletonList items={2} />
      </SkeletonPanel>
      <SkeletonPanel lines={2} />
      <SkeletonPanel lines={2} />
    </ShellSkeleton>
  );
}
