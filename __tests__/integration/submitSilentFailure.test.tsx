import { renderHook, waitFor } from '@testing-library/react';

import { useBalancesBatch } from '@/api/hooks/useBalancesBatch';
import { useEmployeeRequests } from '@/api/hooks/useEmployeeRequests';
import { useSubmitTimeOffRequest } from '@/api/hooks/useSubmitTimeOffRequest';
import { queryKeys } from '@/api/queryKeys';
import type { Balance, TimeOffRequest } from '@/types';
import { resetStore } from '../../mocks/hcm-simulator/index';
import { server } from '../../mocks/server';
import { createQueryWrapper, createTestQueryClient } from '../utils/testUtils';

const employeeId = 'emp-alice';

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
});

afterEach(() => {
  server.resetHandlers();
  resetStore();
  jest.restoreAllMocks();
});

afterAll(() => {
  server.close();
});

describe('useSubmitTimeOffRequest silent failure integration', () => {
  it('restores batch balance after silent HCM failure via onSettled invalidation', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);

    const queryClient = createTestQueryClient();
    const wrapper = createQueryWrapper(queryClient);

    renderHook(() => useBalancesBatch(employeeId), { wrapper });
    renderHook(() => useEmployeeRequests(employeeId), { wrapper });

    const { result } = renderHook(() => useSubmitTimeOffRequest(employeeId), {
      wrapper,
    });

    await waitFor(() => {
      expect(
        queryClient.getQueryData<Balance[]>(queryKeys.balances.batch(employeeId)),
      ).toBeDefined();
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

    await waitFor(() => {
      const batch = queryClient.getQueryData<Balance[]>(
        queryKeys.balances.batch(employeeId),
      );
      const nyc = batch?.find((item) => item.locationId === 'loc-nyc');
      expect(nyc?.availableDays).toBe(12);
    });

    const requests = queryClient.getQueryData<TimeOffRequest[]>(
      queryKeys.requests.list({ employeeId }),
    );
    expect(
      requests?.some(
        (request) => request.startDate === '2026-11-01' && request.endDate === '2026-11-02',
      ),
    ).toBe(false);
  });
});
