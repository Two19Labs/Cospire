import { ShellSkeleton, SkeletonPanel, SkeletonTable } from "@/features/auth/components/shell-skeleton";

// My students: one table.
export default function Loading() {
  return (
    <ShellSkeleton description={false} role="mentor" title="My students">
      <SkeletonPanel title={false}>
        <SkeletonTable columns={5} rows={6} />
      </SkeletonPanel>
    </ShellSkeleton>
  );
}
