import { useQuery } from '@tanstack/react-query';

import { fetchBatchBalances } from '@/api/balances';
import { queryKeys } from '@/api/queryKeys';

const BALANCE_REFETCH_INTERVAL_MS = 60_000;

export function useBalancesBatch(employeeId: string) {
  return useQuery({
    queryKey: queryKeys.balances.batch(employeeId),
    queryFn: () => fetchBatchBalances(employeeId),
    enabled: Boolean(employeeId),
    refetchInterval: BALANCE_REFETCH_INTERVAL_MS,
    refetchOnWindowFocus: true,
  });
}
