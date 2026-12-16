import {
  ShellSkeleton,
  SkeletonForm,
  SkeletonLines,
  SkeletonPanel,
} from "@/features/auth/components/shell-skeleton";

// The round builder: its dates and questions on the left, the student preview on
// the right. No title: it is the round's name, which is what is still loading.
export default function Loading() {
  return (
    <ShellSkeleton role="admin">
      <div className="g2 rb">
        <div className="stack">
          <SkeletonPanel title={false}>
            <SkeletonForm fields={2} />
          </SkeletonPanel>
          <SkeletonPanel lines={5} />
        </div>
        <SkeletonPanel title={false}>
          <SkeletonLines count={6} />
        </SkeletonPanel>
      </div>
    </ShellSkeleton>
  );
}
