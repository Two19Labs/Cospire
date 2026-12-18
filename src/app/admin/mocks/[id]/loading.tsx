import { ShellSkeleton, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

export default function Loading() {
  return (
    <ShellSkeleton heading={null} role="admin" title="Edit mock">
      <div className="summary-card-grid">
        {Array.from({ length: 4 }, (_, index) => <SkeletonPanel key={index} lines={2} />)}
      </div>
      <SkeletonPanel lines={3} />
    </ShellSkeleton>
  );
}
