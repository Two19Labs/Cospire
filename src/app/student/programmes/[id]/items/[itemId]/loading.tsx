import { ShellSkeleton, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

// A reading, a video or a document: its title is the data still loading, then
// one panel. The reading's meta line is not a lede, so none is drawn.
export default function Loading() {
  return (
    <ShellSkeleton description={false} heading={null} role="student">
      <SkeletonPanel lines={8} title={false} />
    </ShellSkeleton>
  );
}
