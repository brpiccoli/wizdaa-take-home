import { apiFetch } from '@/api/client';
import type { Balance } from '@/types';

export async function fetchBatchBalances(employeeId: string): Promise<Balance[]> {
  const params = new URLSearchParams({ employeeId });
  return apiFetch<Balance[]>(`/api/balances/batch?${params.toString()}`);
}

export async function fetchCellBalance(
  employeeId: string,
  locationId: string,
): Promise<Balance> {
  return apiFetch<Balance>(`/api/balances/${employeeId}/${locationId}`);
}
