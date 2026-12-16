import { ShellSkeleton, SkeletonForm, SkeletonLines, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

// An existing mock: its title is the heading, so it shimmers. The step bar, then the first step's fields beside "At a glance".
export default function Loading() {
  return (
    <ShellSkeleton heading={null} role="admin" title="Edit mock">
      <SkeletonLines count={1} />
      <div className="two-col">
        <SkeletonPanel>
          <SkeletonForm fields={6} />
        </SkeletonPanel>
        <SkeletonPanel lines={8} />
      </div>
    </ShellSkeleton>
  );
}
