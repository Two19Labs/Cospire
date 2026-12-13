import { ShellSkeleton, SkeletonPanel, SkeletonTable } from "@/features/auth/components/shell-skeleton";
import { documentsHeading } from "@/features/documents/components/documents-screen";

// The search bar and folder chips over the library table.
export default function Loading() {
  return (
    <ShellSkeleton heading={documentsHeading} role="admin" title="Documents">
      <SkeletonPanel title={false}>
        <SkeletonTable columns={4} rows={6} />
      </SkeletonPanel>
    </ShellSkeleton>
  );
}
