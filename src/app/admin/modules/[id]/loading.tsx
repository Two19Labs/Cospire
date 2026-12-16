import { ShellSkeleton, SkeletonList, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

// A module's own page. No title: it is the module's name, still loading. The
// ordered items, then where it is used, then the settings.
export default function Loading() {
  return (
    <ShellSkeleton description={false} role="admin">
      <SkeletonPanel title={false}>
        <SkeletonList items={4} />
      </SkeletonPanel>
      <SkeletonPanel lines={2} />
      <SkeletonPanel lines={3} />
    </ShellSkeleton>
  );
}
