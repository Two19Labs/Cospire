import { ShellSkeleton, SkeletonForm, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

// The ticket form beside its two hint tiles.
export default function Loading() {
  return (
    <ShellSkeleton description={false} role="student" title="Help">
      <div className="side">
        <SkeletonPanel>
          <SkeletonForm fields={1} />
        </SkeletonPanel>
        <div className="stack">
          <SkeletonPanel lines={2} />
          <SkeletonPanel lines={2} />
        </div>
      </div>
    </ShellSkeleton>
  );
}
