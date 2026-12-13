import {
  ShellSkeleton,
  SkeletonList,
  SkeletonPanel,
} from "@/features/auth/components/shell-skeleton";

// The process's own page. No title: it is the process's name. The tabs, then
// the ordered rounds.
export default function Loading() {
  return (
    <ShellSkeleton role="admin">
      <SkeletonPanel title={false}>
        <SkeletonList items={4} />
      </SkeletonPanel>
    </ShellSkeleton>
  );
}
