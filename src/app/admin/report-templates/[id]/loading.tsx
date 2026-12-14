import {
  ShellSkeleton,
  SkeletonForm,
  SkeletonList,
  SkeletonPanel,
  SkeletonTable,
} from "@/features/auth/components/shell-skeleton";

// One template: its weight sliders with the running total, the component
// details, then its settings and the add-component form. No title: it is the
// template's name.
export default function Loading() {
  return (
    <ShellSkeleton description={false} role="admin">
      <SkeletonPanel>
        <SkeletonList items={4} />
      </SkeletonPanel>
      <SkeletonPanel>
        <SkeletonTable columns={5} rows={4} />
      </SkeletonPanel>
      <SkeletonPanel>
        <SkeletonForm fields={4} />
      </SkeletonPanel>
    </ShellSkeleton>
  );
}
