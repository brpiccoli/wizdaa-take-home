import { renderHook, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';

import { fetchBatchBalances } from '@/api/balances';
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

describe('refetch during submit race', () => {
  it('preserves optimistic batch deduction when a background refetch was in flight at submit time', async () => {
    let releaseBatchFetch!: () => void;
    const batchFetchGate = new Promise<void>((resolve) => {
      releaseBatchFetch = resolve;
    });

    server.use(
      http.get('/api/balances/batch', async () => {
        await batchFetchGate;
        return HttpResponse.json(seedBalances);
      }),
      http.post('/api/requests', async () => {
        await delay(50);
        return HttpResponse.json(
          {
            id: 'req-race-test',
            employeeId,
            employeeName: 'Alice Chen',
            locationId: 'loc-nyc',
            locationName: 'New York HQ',
            startDate: '2026-11-01',
            endDate: '2026-11-02',
            days: 2,
            status: 'pending',
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          } satisfies TimeOffRequest,
          { status: 201 },
        );
      }),
    );

    const queryClient = createTestQueryClient();
    queryClient.setQueryData(queryKeys.balances.batch(employeeId), seedBalances);
    queryClient.setQueryData(queryKeys.requests.list({ employeeId }), []);

    const batchFetchPromise = queryClient.fetchQuery({
      queryKey: queryKeys.balances.batch(employeeId),
      queryFn: () => fetchBatchBalances(employeeId),
    });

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
      const batch = queryClient.getQueryData<Balance[]>(
        queryKeys.balances.batch(employeeId),
      );
      const nyc = batch?.find((item) => item.locationId === 'loc-nyc');
      expect(nyc?.availableDays).toBe(10);
    });

    releaseBatchFetch();
    await batchFetchPromise.catch(() => undefined);

    await waitFor(() => {
      const batch = queryClient.getQueryData<Balance[]>(
        queryKeys.balances.batch(employeeId),
      );
      const nyc = batch?.find((item) => item.locationId === 'loc-nyc');
      expect(nyc?.availableDays).toBe(10);
    });
  });
});
