import { ShellSkeleton, SkeletonTable } from "@/features/auth/components/shell-skeleton";
import { programmesHeading } from "@/features/curriculum/components/courses-screen";

// The search bar, then the course table.
export default function Loading() {
  return (
    <ShellSkeleton description={false} heading={programmesHeading} role="admin" title="Courses">
      <SkeletonTable columns={2} rows={5} />
    </ShellSkeleton>
  );
}
