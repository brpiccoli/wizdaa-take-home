import { Button } from '@/components/ui/button.tsx';
import { Skeleton } from '@/components/ui/skeleton.tsx';
import { BalanceCard } from '@/features/shared/BalanceCard.tsx';
import type { Balance } from '@/types';

export interface BalanceListProps {
  balances?: Balance[];
  isLoading: boolean;
  isError: boolean;
  staleLocationIds?: string[];
  optimisticLocationId?: string | null;
  onRetry?: () => void;
}

export function BalanceList({
  balances,
  isLoading,
  isError,
  staleLocationIds = [],
  optimisticLocationId = null,
  onRetry,
}: BalanceListProps) {
  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2" data-testid="balance-list-loading">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (isError) {
    return (
      <div
        className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        data-testid="balance-list-error"
      >
        <p>Unable to load balances.</p>
        {onRetry ? (
          <Button variant="outline" size="sm" className="mt-3" onClick={onRetry} data-testid="balance-list-retry">
            Try again
          </Button>
        ) : null}
      </div>
    );
  }

  if (!balances?.length) {
    return (
      <div
        className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500"
        data-testid="balance-list-empty"
      >
        No location balances found for this employee.
      </div>
    );
  }

  const hasStale = staleLocationIds.length > 0;

  return (
    <div className="space-y-3" data-testid="balance-list">
      {hasStale ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-amber-800" data-testid="balance-list-stale-banner">
            Some balances may be out of date. Refresh or wait for the next sync.
          </p>
          {onRetry ? (
            <Button
              variant="outline"
              size="sm"
              onClick={onRetry}
              data-testid="balance-list-retry"
            >
              Refresh
            </Button>
          ) : null}
        </div>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        {balances.map((balance) => (
          <BalanceCard
            key={balance.locationId}
            locationName={balance.locationName}
            availableDays={balance.availableDays}
            isStale={staleLocationIds.includes(balance.locationId)}
            isOptimistic={optimisticLocationId === balance.locationId}
          />
        ))}
      </div>
    </div>
  );
}
