import { ShellSkeleton, SkeletonTable } from "@/features/auth/components/shell-skeleton";
import { modulesHeading } from "@/features/modules/components/modules-screen";

// A search bar, then the module table.
export default function Loading() {
  return (
    <ShellSkeleton description={false} heading={modulesHeading} role="admin" title="Modules">
      <SkeletonTable columns={3} rows={5} />
    </ShellSkeleton>
  );
}
