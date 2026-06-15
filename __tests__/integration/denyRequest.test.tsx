import { renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { useDenyRequest } from '@/api/hooks/useDenyRequest';
import { queryKeys } from '@/api/queryKeys';
import type { TimeOffRequest } from '@/types';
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

describe('useDenyRequest integration', () => {
  it('optimistically removes request from pending list and marks it denied', async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(queryKeys.requests.list({ status: 'pending' }), [pendingRequest]);
    queryClient.setQueryData(queryKeys.requests.list({ employeeId: 'emp-bob' }), [
      pendingRequest,
    ]);

    const { result } = renderHook(() => useDenyRequest(), {
      wrapper: createQueryWrapper(queryClient),
    });

    result.current.mutate({
      requestId: pendingRequest.id,
      employeeId: pendingRequest.employeeId,
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    const pending = queryClient.getQueryData<TimeOffRequest[]>(
      queryKeys.requests.list({ status: 'pending' }),
    );
    expect(pending?.some((request) => request.id === pendingRequest.id)).toBe(false);

    const bobRequests = queryClient.getQueryData<TimeOffRequest[]>(
      queryKeys.requests.list({ employeeId: 'emp-bob' }),
    );
    expect(bobRequests?.find((request) => request.id === pendingRequest.id)?.status).toBe(
      'denied',
    );
  });

  it('rolls back optimistic cache when the API returns an error', async () => {
    server.use(
      http.patch('/api/requests/:id', () =>
        HttpResponse.json(
          {
            code: 'HCM_CONFLICT',
            message: 'Request has already been processed.',
          },
          { status: 409 },
        ),
      ),
    );

    const queryClient = createTestQueryClient();
    queryClient.setQueryData(queryKeys.requests.list({ status: 'pending' }), [pendingRequest]);
    queryClient.setQueryData(queryKeys.requests.list({ employeeId: 'emp-bob' }), [
      pendingRequest,
    ]);

    const { result } = renderHook(() => useDenyRequest(), {
      wrapper: createQueryWrapper(queryClient),
    });

    result.current.mutate({
      requestId: pendingRequest.id,
      employeeId: pendingRequest.employeeId,
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(
      queryClient.getQueryData<TimeOffRequest[]>(
        queryKeys.requests.list({ status: 'pending' }),
      ),
    ).toEqual([pendingRequest]);
    expect(
      queryClient.getQueryData<TimeOffRequest[]>(
        queryKeys.requests.list({ employeeId: 'emp-bob' }),
      ),
    ).toEqual([pendingRequest]);
  });
});
