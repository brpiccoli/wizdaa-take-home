import { useMutation, useQueryClient } from '@tanstack/react-query';

import { fetchCellBalance } from '@/api/balances';
import { queryKeys } from '@/api/queryKeys';
import { updateRequestStatus } from '@/api/requests';
import type { Balance, TimeOffRequest } from '@/types';

interface ApproveRequestInput {
  requestId: string;
  employeeId: string;
  locationId: string;
  days: number;
}

interface ApproveMutationContext {
  previousBatch?: Balance[];
  previousCell?: Balance;
  previousPending?: TimeOffRequest[];
  previousEmployeeRequests?: TimeOffRequest[];
}

export function useApproveRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      requestId,
      employeeId,
      locationId,
    }: ApproveRequestInput) => {
      const authoritativeBalance = await fetchCellBalance(
        employeeId,
        locationId,
      );
      queryClient.setQueryData(
        queryKeys.balances.cell(employeeId, locationId),
        authoritativeBalance,
      );

      return updateRequestStatus(requestId, { status: 'approved' });
    },
    onMutate: async ({ requestId, employeeId, locationId, days }) => {
      const batchKey = queryKeys.balances.batch(employeeId);
      const cellKey = queryKeys.balances.cell(employeeId, locationId);
      const pendingKey = queryKeys.requests.list({ status: 'pending' });
      const employeeRequestsKey = queryKeys.requests.list({ employeeId });

      await queryClient.cancelQueries({ queryKey: batchKey });
      await queryClient.cancelQueries({ queryKey: cellKey });
      await queryClient.cancelQueries({ queryKey: pendingKey });
      await queryClient.cancelQueries({ queryKey: employeeRequestsKey });

      const previousBatch = queryClient.getQueryData<Balance[]>(batchKey);
      const previousCell = queryClient.getQueryData<Balance>(cellKey);
      const previousPending =
        queryClient.getQueryData<TimeOffRequest[]>(pendingKey);
      const previousEmployeeRequests =
        queryClient.getQueryData<TimeOffRequest[]>(employeeRequestsKey);

      const applyBalanceDeduction = (balance: Balance): Balance => ({
        ...balance,
        availableDays: Math.max(0, balance.availableDays - days),
        updatedAt: new Date().toISOString(),
      });

      if (previousBatch) {
        queryClient.setQueryData<Balance[]>(
          batchKey,
          previousBatch.map((balance) => {
            if (
              balance.employeeId !== employeeId ||
              balance.locationId !== locationId
            ) {
              return balance;
            }

            return applyBalanceDeduction(balance);
          }),
        );
      }

      if (previousCell) {
        queryClient.setQueryData<Balance>(
          cellKey,
          applyBalanceDeduction(previousCell),
        );
      }

      const markApproved = (request: TimeOffRequest): TimeOffRequest =>
        request.id === requestId
          ? {
              ...request,
              status: 'approved',
              updatedAt: new Date().toISOString(),
            }
          : request;

      if (previousPending) {
        queryClient.setQueryData<TimeOffRequest[]>(
          pendingKey,
          previousPending
            .filter((request) => request.id !== requestId)
            .map(markApproved),
        );
      }

      if (previousEmployeeRequests) {
        queryClient.setQueryData<TimeOffRequest[]>(
          employeeRequestsKey,
          previousEmployeeRequests.map(markApproved),
        );
      }

      return {
        previousBatch,
        previousCell,
        previousPending,
        previousEmployeeRequests,
      } satisfies ApproveMutationContext;
    },
    onError: (_error, { employeeId, locationId }, context) => {
      if (!context) {
        return;
      }

      if (context.previousBatch) {
        queryClient.setQueryData(
          queryKeys.balances.batch(employeeId),
          context.previousBatch,
        );
      }

      if (context.previousCell) {
        queryClient.setQueryData(
          queryKeys.balances.cell(employeeId, locationId),
          context.previousCell,
        );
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
    onSettled: (_data, _error, { employeeId, locationId }) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.balances.batch(employeeId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.balances.cell(employeeId, locationId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.requests.list({ status: 'pending' }),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.requests.list({ employeeId }),
      });
    },
  });
}
