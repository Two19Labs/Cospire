import { templatesHeading } from "@/features/ars-report/components/templates-screen";
import {
  ShellSkeleton,
  SkeletonTable,
  SkeletonPanel,
} from "@/features/auth/components/shell-skeleton";

// The templates table.
export default function Loading() {
  return (
    <ShellSkeleton heading={templatesHeading} role="admin" title="Report templates">
      <SkeletonPanel title={false}>
        <SkeletonTable columns={6} rows={3} />
      </SkeletonPanel>
    </ShellSkeleton>
  );
}
