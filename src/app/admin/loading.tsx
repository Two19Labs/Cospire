import {
  ShellSkeleton,
  SkeletonPanel,
} from "@/features/auth/components/shell-skeleton";

// The Inbox: four figures, then the list on the left and the item on the right.
// The heading greets the admin by name, so it shimmers until the profile
// arrives.
export default function Loading() {
  return (
    <ShellSkeleton description={false} heading={null} role="admin" title="Inbox">
      <div className="admin-inbox">
        <div className="g4">
          {Array.from({ length: 4 }, (_, index) => (
            <SkeletonPanel key={index} lines={1} title={false} />
          ))}
        </div>
        <div className="admin-inbox__split">
          <SkeletonPanel lines={5} title={false} />
          <SkeletonPanel lines={4} />
        </div>
      </div>
    </ShellSkeleton>
  );
}
