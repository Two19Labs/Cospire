import { ShellSkeleton, SkeletonForm, SkeletonLines, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

// An existing question: its ID is the heading, so it shimmers. The type tabs, then the card of fields beside the student preview.
export default function Loading() {
  return (
    <ShellSkeleton description={false} heading={null} role="mentor" title="Edit question">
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
