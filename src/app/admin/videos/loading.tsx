import { ShellSkeleton, SkeletonPanel, SkeletonTable } from "@/features/auth/components/shell-skeleton";
import { videosHeading } from "@/features/video/components/videos-screen";

// The search bar and filter chips over the library table.
export default function Loading() {
  return (
    <ShellSkeleton description={false} heading={videosHeading} role="admin" title="Videos">
      <SkeletonPanel title={false}>
        <SkeletonTable columns={5} rows={6} />
      </SkeletonPanel>
    </ShellSkeleton>
  );
}
