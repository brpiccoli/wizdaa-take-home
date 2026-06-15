import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/api/queryKeys';
import { fetchRequests } from '@/api/requests';

export function useEmployeeRequests(employeeId: string) {
  return useQuery({
    queryKey: queryKeys.requests.list({ employeeId }),
    queryFn: () => fetchRequests({ employeeId }),
    enabled: Boolean(employeeId),
  });
}
