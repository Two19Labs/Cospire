import { ShellSkeleton, SkeletonList, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

// A course's own page. No title: it is the course's name, which is exactly
// what is still loading. The tabs, then the subjects with their modules.
export default function Loading() {
  return (
    <ShellSkeleton role="admin">
      <SkeletonPanel>
        <SkeletonList items={3} />
      </SkeletonPanel>
      <SkeletonPanel>
        <SkeletonList items={2} />
      </SkeletonPanel>
    </ShellSkeleton>
  );
}
