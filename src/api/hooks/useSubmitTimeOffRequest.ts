import { useMutation, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/api/queryKeys';
import { submitRequest } from '@/api/requests';
import type { Balance, SubmitRequestInput, TimeOffRequest } from '@/types';

interface SubmitMutationContext {
  previousBatch?: Balance[];
  previousEmployeeRequests?: TimeOffRequest[];
}

const buildOptimisticRequest = (
  input: SubmitRequestInput,
  balances: Balance[],
): TimeOffRequest => {
  const balance = balances.find(
    (item) =>
      item.employeeId === input.employeeId &&
      item.locationId === input.locationId,
  );
  const now = new Date().toISOString();

  return {
    id: `optimistic-${now}`,
    employeeId: input.employeeId,
    employeeName: '',
    locationId: input.locationId,
    locationName: balance?.locationName ?? '',
    startDate: input.startDate,
    endDate: input.endDate,
    days: input.days,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  };
};

export function useSubmitTimeOffRequest(employeeId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: SubmitRequestInput) => submitRequest(input),
    onMutate: async (input) => {
      const batchKey = queryKeys.balances.batch(employeeId);
      const employeeRequestsKey = queryKeys.requests.list({ employeeId });

      await queryClient.cancelQueries({ queryKey: batchKey });
      await queryClient.cancelQueries({ queryKey: employeeRequestsKey });

      const previousBatch = queryClient.getQueryData<Balance[]>(batchKey);
      const previousEmployeeRequests =
        queryClient.getQueryData<TimeOffRequest[]>(employeeRequestsKey);

      if (previousBatch) {
        queryClient.setQueryData<Balance[]>(
          batchKey,
          previousBatch.map((balance) => {
            if (
              balance.employeeId !== input.employeeId ||
              balance.locationId !== input.locationId
            ) {
              return balance;
            }

            return {
              ...balance,
              availableDays: Math.max(0, balance.availableDays - input.days),
              updatedAt: new Date().toISOString(),
            };
          }),
        );
      }

      if (previousEmployeeRequests) {
        const optimisticRequest = buildOptimisticRequest(
          input,
          previousBatch ?? [],
        );
        queryClient.setQueryData<TimeOffRequest[]>(employeeRequestsKey, [
          optimisticRequest,
          ...previousEmployeeRequests,
        ]);
      }

      return {
        previousBatch,
        previousEmployeeRequests,
      } satisfies SubmitMutationContext;
    },
    onError: (_error, _input, context) => {
      if (!context) {
        return;
      }

      if (context.previousBatch) {
        queryClient.setQueryData(
          queryKeys.balances.batch(employeeId),
          context.previousBatch,
        );
      }

      if (context.previousEmployeeRequests) {
        queryClient.setQueryData(
          queryKeys.requests.list({ employeeId }),
          context.previousEmployeeRequests,
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.balances.batch(employeeId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.requests.list({ employeeId }),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.requests.list({ status: 'pending' }),
      });
    },
  });
}
