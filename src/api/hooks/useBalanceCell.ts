import { useQuery } from '@tanstack/react-query';

import { fetchCellBalance } from '@/api/balances';
import { queryKeys } from '@/api/queryKeys';

export function useBalanceCell(employeeId: string, locationId: string) {
  return useQuery({
    queryKey: queryKeys.balances.cell(employeeId, locationId),
    queryFn: () => fetchCellBalance(employeeId, locationId),
    enabled: Boolean(employeeId && locationId),
  });
}
