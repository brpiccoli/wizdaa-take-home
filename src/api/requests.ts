import { apiFetch } from '@/api/client';
import type {
  RequestFilters,
  SubmitRequestInput,
  TimeOffRequest,
  UpdateRequestStatusInput,
} from '@/types';

const buildRequestsQuery = (filters: RequestFilters = {}): string => {
  const params = new URLSearchParams();

  if (filters.status) {
    params.set('status', filters.status);
  }

  if (filters.employeeId) {
    params.set('employeeId', filters.employeeId);
  }

  const query = params.toString();
  return query ? `?${query}` : '';
};

export async function fetchRequests(
  filters: RequestFilters = {},
): Promise<TimeOffRequest[]> {
  return apiFetch<TimeOffRequest[]>(`/api/requests${buildRequestsQuery(filters)}`);
}

export async function submitRequest(
  input: SubmitRequestInput,
): Promise<TimeOffRequest> {
  return apiFetch<TimeOffRequest>('/api/requests', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateRequestStatus(
  requestId: string,
  input: UpdateRequestStatusInput,
): Promise<TimeOffRequest> {
  return apiFetch<TimeOffRequest>(`/api/requests/${requestId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}
