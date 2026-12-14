import { Skeleton, ShellSkeleton, SkeletonList, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

// The inbox: the greeting (it carries the mentor's name, so it shimmers), the
// list on the left and the chosen item on the right, in the page's own classes.
export default function Loading() {
  return (
    <ShellSkeleton description={false} heading={null} role="mentor" title="Inbox">
      <div aria-hidden="true" className="mx">
        <div className="mx-split">
          <div className="mx-pane">
            <Skeleton className="skeleton--small" width="55%" />
            <SkeletonList items={4} />
          </div>
          <SkeletonPanel lines={5} />
        </div>
      </div>
    </ShellSkeleton>
  );
}
