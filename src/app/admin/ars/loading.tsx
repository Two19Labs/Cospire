import { arsHeading } from "@/features/ars/components/admin-processes";
import {
  ShellSkeleton,
  SkeletonPanel,
} from "@/features/auth/components/shell-skeleton";

// One card per process, two to a line.
export default function Loading() {
  return (
    <ShellSkeleton description={false} heading={arsHeading} role="admin" title="ARS processes">
      <div className="g2">
        <SkeletonPanel lines={2} />
        <SkeletonPanel lines={2} />
      </div>
    </ShellSkeleton>
  );
}
