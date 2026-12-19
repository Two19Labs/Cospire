import {
  ShellSkeleton,
  SkeletonPanel,
} from "@/features/auth/components/shell-skeleton";

// The course's subject picker: no title (it is the course's name, still
// loading), then the grid of subject cards.
export default function Loading() {
  return (
    <ShellSkeleton description={false} heading={null} role="student">
      <div className="card-grid">
        {Array.from({ length: 4 }, (_, index) => (
          <SkeletonPanel key={index} lines={2} />
        ))}
      </div>
    </ShellSkeleton>
  );
}
