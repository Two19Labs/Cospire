import {
  ShellSkeleton,
  SkeletonPanel,
  SkeletonTable,
} from "@/features/auth/components/shell-skeleton";
import { usersHeading } from "@/features/admin/components/users-screen";

// A search bar over a paginated table of people. v9 hides the full-stop
// subtitle, so the skeleton has no lede either.
export default function Loading() {
  return (
    <ShellSkeleton description={false} heading={usersHeading} role="admin" title="Users">
      <SkeletonPanel title={false}>
        <SkeletonTable columns={4} rows={6} />
      </SkeletonPanel>
    </ShellSkeleton>
  );
}
