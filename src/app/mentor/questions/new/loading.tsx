import { ShellSkeleton, SkeletonForm, SkeletonLines, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

// New question: the type tabs, then the card of fields beside the student preview.
export default function Loading() {
  return (
    <ShellSkeleton description={false} heading="New question" role="mentor" title="New question">
      <SkeletonLines count={1} />
      <div className="g2">
        <SkeletonPanel title={false}>
          <SkeletonForm fields={6} />
        </SkeletonPanel>
        <SkeletonPanel lines={4} />
      </div>
    </ShellSkeleton>
  );
}
