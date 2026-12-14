import { ShellSkeleton, SkeletonForm, SkeletonLines, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

// The mock builder: the step bar, then the first step's fields beside "At a glance".
export default function Loading() {
  return (
    <ShellSkeleton heading="Build a mock test" role="admin" title="New mock">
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
