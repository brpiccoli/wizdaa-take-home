import { http, HttpResponse } from 'msw';
import {
  getBatchBalances,
  getCellBalance,
  getRequests,
  submitRequest,
  triggerAnniversary,
  updateRequestStatus,
} from '../hcm-simulator/index.ts';
import type { RequestStatus } from '../hcm-simulator/types.ts';

const errorBody = (code: string, message: string) => ({ code, message });

const mapResult =(result: Awaited<ReturnType<typeof getBatchBalances>>) => {
  if (result.error) {
    return HttpResponse.json(
      errorBody(result.error.code, result.error.message),
      { status: result.error.status },
    );
  }

  return HttpResponse.json(result.data);
};

export const handlers = [
  http.get('/api/balances/batch', async ({ request }) => {
    const url = new URL(request.url);
    const employeeId = url.searchParams.get('employeeId') ?? '';
    const result = await getBatchBalances(employeeId);
    return mapResult(result);
  }),

  http.get('/api/balances/:employeeId/:locationId', async ({ params }) => {
    const employeeId = String(params.employeeId);
    const locationId = String(params.locationId);
    const result = await getCellBalance(employeeId, locationId);

    if (result.error) {
      return HttpResponse.json(
        errorBody(result.error.code, result.error.message),
        { status: result.error.status },
      );
    }

    return HttpResponse.json(result.data);
  }),

  http.get('/api/requests', async ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status') as RequestStatus | null;
    const employeeId = url.searchParams.get('employeeId') ?? undefined;

    const result = await getRequests({
      status: status ?? undefined,
      employeeId,
    });

    return HttpResponse.json(result.data ?? []);
  }),

  http.post('/api/requests', async ({ request }) => {
    const body = (await request.json()) as {
      employeeId?: string;
      locationId?: string;
      startDate?: string;
      endDate?: string;
      days?: number;
    };

    const result = await submitRequest({
      employeeId: body.employeeId ?? '',
      locationId: body.locationId ?? '',
      startDate: body.startDate ?? '',
      endDate: body.endDate ?? '',
      days: Number(body.days),
    });

    if (result.error) {
      return HttpResponse.json(
        errorBody(result.error.code, result.error.message),
        { status: result.error.status },
      );
    }

    return HttpResponse.json(result.data, { status: 201 });
  }),

  http.patch('/api/requests/:id', async ({ params, request }) => {
    const requestId = String(params.id);
    const body = (await request.json()) as { status?: 'approved' | 'denied' };

    if (!body.status || (body.status !== 'approved' && body.status !== 'denied')) {
      return HttpResponse.json(
        errorBody(
          'INVALID_REQUEST',
          'Field "status" must be either "approved" or "denied".',
        ),
        { status: 422 },
      );
    }

    const result = await updateRequestStatus(requestId, { status: body.status });

    if (result.error) {
      return HttpResponse.json(
        errorBody(result.error.code, result.error.message),
        { status: result.error.status },
      );
    }

    return HttpResponse.json(result.data);
  }),

  http.post('/api/simulate/anniversary', async ({ request }) => {
    let body: {
      employeeId?: string;
      locationId?: string;
      bonusDays?: number;
    } = {};

    try {
      body = (await request.json()) as typeof body;
    } catch {
      body = {};
    }

    const result = await triggerAnniversary(body);

    if (result.error) {
      return HttpResponse.json(
        errorBody(result.error.code, result.error.message),
        { status: result.error.status },
      );
    }

    return HttpResponse.json({ balances: result.data });
  }),
];
