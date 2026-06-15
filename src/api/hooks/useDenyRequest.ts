import { useMutation, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/api/queryKeys';
import { updateRequestStatus } from '@/api/requests';
import type { TimeOffRequest } from '@/types';

interface DenyRequestInput {
  requestId: string;
  employeeId: string;
}

interface DenyMutationContext {
  previousPending?: TimeOffRequest[];
  previousEmployeeRequests?: TimeOffRequest[];
}

export function useDenyRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ requestId }: DenyRequestInput) =>
      updateRequestStatus(requestId, { status: 'denied' }),
    onMutate: async ({ requestId, employeeId }) => {
      const pendingKey = queryKeys.requests.list({ status: 'pending' });
      const employeeRequestsKey = queryKeys.requests.list({ employeeId });

      await queryClient.cancelQueries({ queryKey: pendingKey });
      await queryClient.cancelQueries({ queryKey: employeeRequestsKey });

      const previousPending =
        queryClient.getQueryData<TimeOffRequest[]>(pendingKey);
      const previousEmployeeRequests =
        queryClient.getQueryData<TimeOffRequest[]>(employeeRequestsKey);

      const markDenied = (request: TimeOffRequest): TimeOffRequest =>
        request.id === requestId
          ? {
              ...request,
              status: 'denied',
              updatedAt: new Date().toISOString(),
            }
          : request;

      if (previousPending) {
        queryClient.setQueryData<TimeOffRequest[]>(
          pendingKey,
          previousPending
            .filter((request) => request.id !== requestId)
            .map(markDenied),
        );
      }

      if (previousEmployeeRequests) {
        queryClient.setQueryData<TimeOffRequest[]>(
          employeeRequestsKey,
          previousEmployeeRequests.map(markDenied),
        );
      }

      return {
        previousPending,
        previousEmployeeRequests,
      } satisfies DenyMutationContext;
    },
    onError: (_error, { employeeId }, context) => {
      if (!context) {
        return;
      }

      if (context.previousPending) {
        queryClient.setQueryData(
          queryKeys.requests.list({ status: 'pending' }),
          context.previousPending,
        );
      }

      if (context.previousEmployeeRequests) {
        queryClient.setQueryData(
          queryKeys.requests.list({ employeeId }),
          context.previousEmployeeRequests,
        );
      }
    },
    onSettled: (_data, _error, { employeeId }) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.requests.list({ status: 'pending' }),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.requests.list({ employeeId }),
      });
    },
  });
}
