import { renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { useSubmitTimeOffRequest } from '@/api/hooks/useSubmitTimeOffRequest';
import { queryKeys } from '@/api/queryKeys';
import type { Balance, TimeOffRequest } from '@/types';
import { resetStore } from '../../mocks/hcm-simulator/index';
import { server } from '../../mocks/server';
import { createQueryWrapper, createTestQueryClient } from '../utils/testUtils';

const employeeId = 'emp-alice';

const seedBalances: Balance[] = [
  {
    employeeId,
    locationId: 'loc-nyc',
    locationName: 'New York HQ',
    availableDays: 12,
    version: 3,
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    employeeId,
    locationId: 'loc-sf',
    locationName: 'San Francisco',
    availableDays: 8,
    version: 2,
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

const seedRequests: TimeOffRequest[] = [
  {
    id: 'req-seed',
    employeeId,
    employeeName: 'Alice Chen',
    locationId: 'loc-nyc',
    locationName: 'New York HQ',
    startDate: '2026-05-01',
    endDate: '2026-05-02',
    days: 2,
    status: 'approved',
    createdAt: '2026-01-01T00:00:00.000Z',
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

describe('useSubmitTimeOffRequest integration', () => {
  it('applies optimistic balance and request updates on success', async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(queryKeys.balances.batch(employeeId), seedBalances);
    queryClient.setQueryData(queryKeys.requests.list({ employeeId }), seedRequests);

    const { result } = renderHook(() => useSubmitTimeOffRequest(employeeId), {
      wrapper: createQueryWrapper(queryClient),
    });

    result.current.mutate({
      employeeId,
      locationId: 'loc-nyc',
      startDate: '2026-11-01',
      endDate: '2026-11-02',
      days: 2,
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    const batch = queryClient.getQueryData<Balance[]>(
      queryKeys.balances.batch(employeeId),
    );
    const nyc = batch?.find((item) => item.locationId === 'loc-nyc');
    expect(nyc?.availableDays).toBe(10);

    const requests = queryClient.getQueryData<TimeOffRequest[]>(
      queryKeys.requests.list({ employeeId }),
    );
    expect(requests?.some((request) => request.id.startsWith('req-'))).toBe(true);
  });

  it('rolls back optimistic cache when the API returns 409', async () => {
    server.use(
      http.post('/api/requests', () =>
        HttpResponse.json(
          {
            code: 'INSUFFICIENT_BALANCE',
            message: 'Insufficient time-off balance for the selected location.',
          },
          { status: 409 },
        ),
      ),
    );

    const queryClient = createTestQueryClient();
    queryClient.setQueryData(queryKeys.balances.batch(employeeId), seedBalances);
    queryClient.setQueryData(queryKeys.requests.list({ employeeId }), seedRequests);

    const { result } = renderHook(() => useSubmitTimeOffRequest(employeeId), {
      wrapper: createQueryWrapper(queryClient),
    });

    result.current.mutate({
      employeeId,
      locationId: 'loc-nyc',
      startDate: '2026-11-01',
      endDate: '2026-11-05',
      days: 50,
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(
      queryClient.getQueryData<Balance[]>(queryKeys.balances.batch(employeeId)),
    ).toEqual(seedBalances);
    expect(
      queryClient.getQueryData<TimeOffRequest[]>(
        queryKeys.requests.list({ employeeId }),
      ),
    ).toEqual(seedRequests);
  });
});
