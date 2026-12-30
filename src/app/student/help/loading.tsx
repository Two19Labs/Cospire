import { ShellSkeleton, SkeletonForm, SkeletonLines, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

// The help form under its own title and short note, beside its two hint tiles.
export default function Loading() {
  return (
    <ShellSkeleton description={false} role="student" title="Help">
      <div className="side">
        <SkeletonPanel>
          <SkeletonLines count={2} />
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
