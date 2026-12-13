import { ShellSkeleton, SkeletonPanel, SkeletonTable } from "@/features/auth/components/shell-skeleton";
import { supportTitle } from "@/features/support/components/inbox-screen";

// The two tabs, then the queue's table.
export default function Loading() {
  return (
    <ShellSkeleton role="admin" title={supportTitle}>
      <SkeletonPanel title={false}>
        <SkeletonTable columns={5} rows={5} />
      </SkeletonPanel>
    </ShellSkeleton>
  );
}
