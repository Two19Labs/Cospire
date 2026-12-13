import { ShellSkeleton, SkeletonTable } from "@/features/auth/components/shell-skeleton";
import { modulesHeading } from "@/features/modules/components/modules-screen";

// A search bar, the module table, then the add-a-module form.
export default function Loading() {
  return (
    <ShellSkeleton heading={modulesHeading} role="admin" title="Modules">
      <SkeletonTable columns={2} rows={5} />
    </ShellSkeleton>
  );
}
