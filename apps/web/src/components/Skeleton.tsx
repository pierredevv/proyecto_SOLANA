import { cn } from '../utils/cn';

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn('skeleton-shimmer rounded-xl', className)}
      aria-hidden="true"
    />
  );
}

export function GroupCardSkeleton() {
  return (
    <div className="surface space-y-4 p-6" aria-busy="true">
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-4/5" />
      <div className="grid grid-cols-3 gap-3 pt-2">
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
      </div>
    </div>
  );
}
