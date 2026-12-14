import { ShellSkeleton, SkeletonForm, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

// One card holding the ticket form.
export default function Loading() {
  return (
    <ShellSkeleton description={false} role="mentor" title="Help">
      <SkeletonPanel>
        <SkeletonForm fields={1} />
      </SkeletonPanel>
    </ShellSkeleton>
  );
}
