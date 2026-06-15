import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/api/queryKeys';
import { fetchRequests } from '@/api/requests';

export function usePendingRequests() {
  return useQuery({
    queryKey: queryKeys.requests.list({ status: 'pending' }),
    queryFn: () => fetchRequests({ status: 'pending' }),
  });
}
