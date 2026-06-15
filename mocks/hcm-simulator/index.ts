import {
  applyAnniversaryBonus,
  deductBalance,
  getAnniversaryBonusDays,
  getStaleBalance,
  hasInsufficientBalance,
  insufficientBalanceError,
  invalidRequestError,
  notFoundBalanceError,
  notFoundRequestError,
  shouldReturnStaleRead,
  shouldSilentFail,
  simulateNetworkDelay,
  conflictError,
} from './behaviors.ts';
import {
  addRequest,
  findEmployeeName,
  findLocationName,
  getBalanceRecord,
  getRequestById,
  getStore,
  hasAnniversaryBeenApplied,
  listBalancesForEmployee,
  markAnniversaryApplied,
  nextRequestId,
  resetStore,
  setBalanceRecord,
  updateRequest,
} from './store.ts';
import type {
  AnniversaryInput,
  Balance,
  BalanceRecord,
  OperationResult,
  RequestFilters,
  SubmitRequestInput,
  TimeOffRequest,
  UpdateRequestStatusInput,
} from './types.ts';

export { resetStore };

const toBalanceDto = (record: BalanceRecord): Balance => ({
  employeeId: record.employeeId,
  locationId: record.locationId,
  locationName: record.locationName,
  availableDays: record.availableDays,
  version: record.version,
  updatedAt: record.updatedAt,
});

export const getBatchBalances = async (
  employeeId: string,
): Promise<OperationResult<Balance[]>> => {
  await simulateNetworkDelay();

  if (!employeeId.trim()) {
    return {
      error: invalidRequestError('Query parameter "employeeId" is required.'),
    };
  }

  const balances = listBalancesForEmployee(employeeId).map(toBalanceDto);
  if (balances.length === 0) {
    return {
      error: {
        status: 404,
        code: 'EMPLOYEE_NOT_FOUND',
        message: `Employee "${employeeId}" was not found or has no assigned locations.`,
      },
    };
  }

  return { data: balances };
};

export const getCellBalance = async (
  employeeId: string,
  locationId: string,
): Promise<OperationResult<Balance>> => {
  await simulateNetworkDelay();

  const record = getBalanceRecord(employeeId, locationId);
  if (!record) {
    return { error: notFoundBalanceError(employeeId, locationId) };
  }

  if (shouldReturnStaleRead()) {
    return { data: toBalanceDto(getStaleBalance(record)) };
  }

  return { data: toBalanceDto(record) };
};

export const getRequests = async (
  filters: RequestFilters = {},
): Promise<OperationResult<TimeOffRequest[]>> => {
  await simulateNetworkDelay();

  let requests = [...getStore().requests];

  if (filters.status) {
    requests = requests.filter((request) => request.status === filters.status);
  }

  if (filters.employeeId) {
    requests = requests.filter((request) => request.employeeId === filters.employeeId);
  }

  return { data: requests };
};

export const submitRequest = async (
  input: SubmitRequestInput,
): Promise<OperationResult<TimeOffRequest>> => {
  await simulateNetworkDelay();

  if (!input.employeeId || !input.locationId) {
    return {
      error: invalidRequestError('Fields "employeeId" and "locationId" are required.'),
    };
  }

  if (!input.startDate || !input.endDate) {
    return {
      error: invalidRequestError('Fields "startDate" and "endDate" are required.'),
    };
  }

  if (!Number.isFinite(input.days) || input.days <= 0) {
    return {
      error: invalidRequestError('Field "days" must be a positive number.'),
    };
  }

  const balance = getBalanceRecord(input.employeeId, input.locationId);
  if (!balance) {
    return { error: notFoundBalanceError(input.employeeId, input.locationId) };
  }

  if (hasInsufficientBalance(balance, input.days)) {
    return { error: insufficientBalanceError() };
  }

  const now = new Date().toISOString();
  const request: TimeOffRequest = {
    id: nextRequestId(),
    employeeId: input.employeeId,
    employeeName: findEmployeeName(input.employeeId),
    locationId: input.locationId,
    locationName: findLocationName(input.locationId),
    startDate: input.startDate,
    endDate: input.endDate,
    days: input.days,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  };

  if (shouldSilentFail()) {
    return { data: request, silentFailure: true };
  }

  addRequest(request);

  return { data: request };
};

export const updateRequestStatus = async (
  requestId: string,
  input: UpdateRequestStatusInput,
): Promise<OperationResult<TimeOffRequest>> => {
  await simulateNetworkDelay();

  const existing = getRequestById(requestId);
  if (!existing) {
    return { error: notFoundRequestError(requestId) };
  }

  if (existing.status !== 'pending') {
    return {
      error: conflictError(
        `Request "${requestId}" has already been ${existing.status} and cannot be changed.`,
      ),
    };
  }

  if (input.status === 'approved') {
    const balance = getBalanceRecord(existing.employeeId, existing.locationId);
    if (!balance) {
      return {
        error: notFoundBalanceError(existing.employeeId, existing.locationId),
      };
    }

    if (hasInsufficientBalance(balance, existing.days)) {
      return { error: insufficientBalanceError() };
    }

    if (shouldSilentFail()) {
      return {
        data: {
          ...existing,
          status: 'approved',
          updatedAt: new Date().toISOString(),
        },
        silentFailure: true,
      };
    }

    setBalanceRecord(deductBalance(balance, existing.days));
  }

  if (shouldSilentFail() && input.status === 'denied') {
    return {
      data: {
        ...existing,
        status: 'denied',
        updatedAt: new Date().toISOString(),
      },
      silentFailure: true,
    };
  }

  const updated = updateRequest(requestId, (request) => ({
    ...request,
    status: input.status,
    updatedAt: new Date().toISOString(),
  }));

  if (!updated) {
    return { error: notFoundRequestError(requestId) };
  }

  return { data: updated };
};

export const triggerAnniversary = async (
  input: AnniversaryInput = {},
): Promise<OperationResult<Balance[]>> => {
  await simulateNetworkDelay();

  const bonusDays = getAnniversaryBonusDays(input.bonusDays);
  const targetEmployeeId = input.employeeId ?? 'emp-alice';
  const targetLocationId = input.locationId ?? 'loc-nyc';

  if (hasAnniversaryBeenApplied(targetEmployeeId, targetLocationId)) {
    return {
      error: conflictError(
        'Work anniversary bonus has already been applied for this employee and location.',
      ),
    };
  }

  const balance = getBalanceRecord(targetEmployeeId, targetLocationId);
  if (!balance) {
    return { error: notFoundBalanceError(targetEmployeeId, targetLocationId) };
  }

  const updated = applyAnniversaryBonus(balance, bonusDays);
  setBalanceRecord(updated);
  markAnniversaryApplied(targetEmployeeId, targetLocationId);

  return { data: [toBalanceDto(updated)] };
};
