import { mocksHeading } from "@/features/question-bank/components/mocks-screen";
import { ShellSkeleton, SkeletonPanel, SkeletonTable } from "@/features/auth/components/shell-skeleton";
export default function Loading() { return <ShellSkeleton description={false} heading={mocksHeading} role="admin" title="Mock tests"><SkeletonPanel title={false}><SkeletonTable columns={5} rows={6} /></SkeletonPanel></ShellSkeleton>; }
