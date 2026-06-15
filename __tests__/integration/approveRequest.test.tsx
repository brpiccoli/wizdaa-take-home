import { renderHook, waitFor } from '@testing-library/react';

import { useApproveRequest } from '@/api/hooks/useApproveRequest';
import { queryKeys } from '@/api/queryKeys';
import type { Balance, TimeOffRequest } from '@/types';
import { resetStore } from '../../mocks/hcm-simulator/index';
import { server } from '../../mocks/server';
import { createQueryWrapper, createTestQueryClient } from '../utils/testUtils';

const pendingRequest: TimeOffRequest = {
  id: 'req-1001',
  employeeId: 'emp-bob',
  employeeName: 'Bob Martinez',
  locationId: 'loc-nyc',
  locationName: 'New York HQ',
  startDate: '2026-07-01',
  endDate: '2026-07-03',
  days: 3,
  status: 'pending',
  createdAt: '2026-06-01T00:00:00.000Z',
  updatedAt: '2026-06-01T00:00:00.000Z',
};

const bobBalances: Balance[] = [
  {
    employeeId: 'emp-bob',
    locationId: 'loc-nyc',
    locationName: 'New York HQ',
    availableDays: 3,
    version: 4,
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
});

afterEach(() => {
  server.resetHandlers();
  resetStore();
});

afterAll(() => {
  server.close();
});

describe('useApproveRequest integration', () => {
  it('fetches authoritative cell balance then approves and updates caches', async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(queryKeys.balances.batch('emp-bob'), bobBalances);
    queryClient.setQueryData(queryKeys.balances.cell('emp-bob', 'loc-nyc'), bobBalances[0]);
    queryClient.setQueryData(queryKeys.requests.list({ status: 'pending' }), [pendingRequest]);
    queryClient.setQueryData(queryKeys.requests.list({ employeeId: 'emp-bob' }), [
      pendingRequest,
    ]);

    const { result } = renderHook(() => useApproveRequest(), {
      wrapper: createQueryWrapper(queryClient),
    });

    result.current.mutate({
      requestId: pendingRequest.id,
      employeeId: pendingRequest.employeeId,
      locationId: pendingRequest.locationId,
      days: pendingRequest.days,
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data?.status).toBe('approved');

    const pending = queryClient.getQueryData<TimeOffRequest[]>(
      queryKeys.requests.list({ status: 'pending' }),
    );
    expect(pending?.some((request) => request.id === pendingRequest.id)).toBe(false);

    const bobRequests = queryClient.getQueryData<TimeOffRequest[]>(
      queryKeys.requests.list({ employeeId: 'emp-bob' }),
    );
    expect(bobRequests?.find((request) => request.id === pendingRequest.id)?.status).toBe(
      'approved',
    );
  });
});
