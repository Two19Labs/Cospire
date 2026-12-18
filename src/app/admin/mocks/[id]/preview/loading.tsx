import { ShellSkeleton, SkeletonPanel } from "@/features/auth/components/shell-skeleton";

export default function Loading() {
  return <ShellSkeleton heading={null} role="admin" title="Student preview"><SkeletonPanel lines={6} /></ShellSkeleton>;
}
