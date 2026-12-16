import { ShellSkeleton, SkeletonForm, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

// The report editor: the parts on the left, the student's preview on the right.
export default function Loading() {
  return (
    <ShellSkeleton role="mentor">
      <div aria-hidden="true" className="mx">
        <div className="mx-editor">
          <div className="stack">
            <SkeletonPanel title={false}>
              <SkeletonForm fields={3} />
            </SkeletonPanel>
            <SkeletonPanel title={false}>
              <SkeletonForm fields={3} />
            </SkeletonPanel>
            <SkeletonPanel title={false}>
              <SkeletonForm fields={1} />
            </SkeletonPanel>
          </div>
          <SkeletonPanel lines={4} />
        </div>
      </div>
    </ShellSkeleton>
  );
}
