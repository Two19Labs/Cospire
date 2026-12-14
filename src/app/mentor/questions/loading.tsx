import { ShellSkeleton, SkeletonPanel, SkeletonTable } from "@/features/auth/components/shell-skeleton";

// The search bar and its chips, then a table of questions.
export default function Loading() {
  return (
    <ShellSkeleton role="mentor" title="Question bank">
      <SkeletonPanel title={false}>
        <SkeletonTable columns={4} rows={8} />
      </SkeletonPanel>
    </ShellSkeleton>
  );
}
