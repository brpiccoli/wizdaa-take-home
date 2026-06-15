import { useQueries } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';

import { fetchCellBalance } from '@/api/balances';
import {
  useBalancesBatch,
  useEmployeeRequests,
  useSubmitTimeOffRequest,
} from '@/api/hooks';
import { queryKeys } from '@/api/queryKeys';
import { Button } from '@/components/ui/button.tsx';
import { toast } from '@/components/ui/use-toast.ts';
import { BalanceList } from '@/features/shared/BalanceList.tsx';
import { RequestForm } from '@/features/shared/RequestForm.tsx';
import { RequestHistory } from '@/features/shared/RequestHistory.tsx';
import type { Balance } from '@/types';
import { detectBalanceIncreases } from '@/lib/reconcile.ts';

export function EmployeeView() {
  const { employeeId = '' } = useParams<{ employeeId: string }>();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const previousBalancesRef = useRef<Balance[] | undefined>(undefined);

  const balancesQuery = useBalancesBatch(employeeId);
  const requestsQuery = useEmployeeRequests(employeeId);
  const submitMutation = useSubmitTimeOffRequest(employeeId);

  const cellQueries = useQueries({
    queries: (balancesQuery.data ?? []).map((balance) => ({
      queryKey: queryKeys.balances.cell(employeeId, balance.locationId),
      queryFn: () => fetchCellBalance(employeeId, balance.locationId),
      enabled: Boolean(employeeId && balance.locationId),
    })),
  });

  const staleLocationIds = useMemo(() => {
    if (!balancesQuery.data?.length) {
      return [] as string[];
    }

    return balancesQuery.data
      .filter((balance, index) => {
        const cell = cellQueries[index]?.data;
        if (!cell) {
          return false;
        }

        return (
          cell.version !== balance.version || cell.availableDays !== balance.availableDays
        );
      })
      .map((balance) => balance.locationId);
  }, [balancesQuery.data, cellQueries]);

  useEffect(() => {
    const increases = detectBalanceIncreases(
      previousBalancesRef.current,
      balancesQuery.data,
    );

    increases.forEach((increase) => {
      toast({
        title: 'Work anniversary bonus',
        description: `+${increase.deltaDays} days added at ${increase.locationName}.`,
      });
    });

    previousBalancesRef.current = balancesQuery.data;
  }, [balancesQuery.data]);

  const optimisticLocationId = useMemo(() => {
    if (!submitMutation.isPending) {
      return null;
    }

    return submitMutation.variables?.locationId ?? null;
  }, [submitMutation.isPending, submitMutation.variables?.locationId]);

  return (
    <div className="mx-auto max-w-5xl space-y-8 p-6" data-testid="employee-view">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Employee time off</h1>
          <p className="text-sm text-slate-500">View balances and submit requests.</p>
        </div>
        <Button
          variant="outline"
          onClick={() => void balancesQuery.refetch()}
          data-testid="employee-refresh-balances"
        >
          Refresh balances
        </Button>
      </header>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Balances by location</h2>
        <BalanceList
          balances={balancesQuery.data}
          isLoading={balancesQuery.isLoading}
          isError={balancesQuery.isError}
          staleLocationIds={staleLocationIds}
          optimisticLocationId={optimisticLocationId}
          onRetry={() => void balancesQuery.refetch()}
        />
      </section>

      <section>
        <RequestForm
          employeeId={employeeId}
          locations={balancesQuery.data ?? []}
          isSubmitting={submitMutation.isPending}
          errorMessage={submitError}
          onSubmit={(values) => {
            setSubmitError(null);
            submitMutation.mutate(
              {
                employeeId,
                locationId: values.locationId,
                startDate: values.startDate,
                endDate: values.endDate,
                days: values.days,
              },
              {
                onError: (error) => {
                  setSubmitError(error instanceof Error ? error.message : 'Submission failed.');
                },
              },
            );
          }}
        />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Request history</h2>
        <RequestHistory
          requests={requestsQuery.data}
          isLoading={requestsQuery.isLoading}
          isError={requestsQuery.isError}
        />
      </section>
    </div>
  );
}
