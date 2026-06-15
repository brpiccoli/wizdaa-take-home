import type { RequestFilters } from '@/types';

export const queryKeys = {
  balances: {
    all: ['balances'] as const,
    batch: (employeeId: string) =>
      [...queryKeys.balances.all, 'batch', employeeId] as const,
    cell: (employeeId: string, locationId: string) =>
      [...queryKeys.balances.all, 'cell', employeeId, locationId] as const,
  },
  requests: {
    all: ['requests'] as const,
    list: (filters: RequestFilters = {}) =>
      [...queryKeys.requests.all, 'list', filters] as const,
  },
};
