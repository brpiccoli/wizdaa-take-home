import type {
  BalanceRecord,
  HcmStoreState,
  TimeOffRequestRecord,
} from './types.ts';

const balanceKey = (employeeId: string, locationId: string): string =>
  `${employeeId}:${locationId}`;

const isoNow = (): string => new Date().toISOString();

const createBalance = (
  employeeId: string,
  locationId: string,
  locationName: string,
  availableDays: number,
  version: number,
): BalanceRecord => ({
  employeeId,
  locationId,
  locationName,
  availableDays,
  version,
  updatedAt: isoNow(),
});

const seedEmployees = () => [
  { id: 'emp-alice', displayName: 'Alice Chen' },
  { id: 'emp-bob', displayName: 'Bob Martinez' },
  { id: 'emp-carol', displayName: 'Carol Williams' },
];

const seedLocations = () => [
  { id: 'loc-nyc', name: 'New York HQ' },
  { id: 'loc-sf', name: 'San Francisco' },
  { id: 'loc-london', name: 'London' },
  { id: 'loc-austin', name: 'Austin' },
];

const seedBalances = (): Map<string, BalanceRecord> => {
  const balances = new Map<string, BalanceRecord>();
  const rows: Array<[string, string, string, number, number]> = [
    ['emp-alice', 'loc-nyc', 'New York HQ', 12, 3],
    ['emp-alice', 'loc-sf', 'San Francisco', 8, 2],
    ['emp-alice', 'loc-london', 'London', 5, 1],
    ['emp-bob', 'loc-nyc', 'New York HQ', 3, 4],
    ['emp-bob', 'loc-austin', 'Austin', 10, 2],
    ['emp-bob', 'loc-sf', 'San Francisco', 6, 1],
    ['emp-carol', 'loc-london', 'London', 15, 5],
    ['emp-carol', 'loc-nyc', 'New York HQ', 7, 3],
    ['emp-carol', 'loc-austin', 'Austin', 4, 2],
  ];

  for (const [employeeId, locationId, locationName, days, version] of rows) {
    balances.set(
      balanceKey(employeeId, locationId),
      createBalance(employeeId, locationId, locationName, days, version),
    );
  }

  return balances;
};

const seedRequests = (): TimeOffRequestRecord[] => {
  const createdAt = new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString();
  const updatedAt = createdAt;

  return [
    {
      id: 'req-1001',
      employeeId: 'emp-bob',
      employeeName: 'Bob Martinez',
      locationId: 'loc-nyc',
      locationName: 'New York HQ',
      startDate: '2026-07-01',
      endDate: '2026-07-03',
      days: 3,
      status: 'pending',
      createdAt,
      updatedAt,
    },
    {
      id: 'req-1002',
      employeeId: 'emp-carol',
      employeeName: 'Carol Williams',
      locationId: 'loc-london',
      locationName: 'London',
      startDate: '2026-08-11',
      endDate: '2026-08-15',
      days: 5,
      status: 'pending',
      createdAt,
      updatedAt,
    },
    {
      id: 'req-1003',
      employeeId: 'emp-alice',
      employeeName: 'Alice Chen',
      locationId: 'loc-sf',
      locationName: 'San Francisco',
      startDate: '2026-06-20',
      endDate: '2026-06-21',
      days: 2,
      status: 'pending',
      createdAt,
      updatedAt,
    },
    {
      id: 'req-0999',
      employeeId: 'emp-alice',
      employeeName: 'Alice Chen',
      locationId: 'loc-nyc',
      locationName: 'New York HQ',
      startDate: '2026-05-01',
      endDate: '2026-05-02',
      days: 2,
      status: 'approved',
      createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 14).toISOString(),
      updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 10).toISOString(),
    },
  ];
};

const createInitialState = (): HcmStoreState => ({
  employees: seedEmployees(),
  locations: seedLocations(),
  balances: seedBalances(),
  requests: seedRequests(),
  anniversaryApplied: new Set<string>(),
});

let store: HcmStoreState = createInitialState();

export const getStore = (): HcmStoreState => store;

export const resetStore = (): void => {
  store = createInitialState();
};

export const findEmployeeName = (employeeId: string): string => {
  const employee = store.employees.find((item) => item.id === employeeId);
  return employee?.displayName ?? 'Unknown employee';
};

export const findLocationName = (locationId: string): string => {
  const location = store.locations.find((item) => item.id === locationId);
  return location?.name ?? 'Unknown location';
};

export const getBalanceRecord = (
  employeeId: string,
  locationId: string,
): BalanceRecord | undefined => store.balances.get(balanceKey(employeeId, locationId));

export const setBalanceRecord = (record: BalanceRecord): void => {
  store.balances.set(balanceKey(record.employeeId, record.locationId), record);
};

export const listBalancesForEmployee = (employeeId: string): BalanceRecord[] =>
  Array.from(store.balances.values()).filter((balance) => balance.employeeId === employeeId);

export const listAllBalances = (): BalanceRecord[] => Array.from(store.balances.values());

export const addRequest = (request: TimeOffRequestRecord): void => {
  store.requests = [request, ...store.requests];
};

export const updateRequest = (
  requestId: string,
  updater: (request: TimeOffRequestRecord) => TimeOffRequestRecord,
): TimeOffRequestRecord | undefined => {
  const index = store.requests.findIndex((request) => request.id === requestId);
  if (index === -1) {
    return undefined;
  }

  const updated = updater(store.requests[index]);
  store.requests[index] = updated;
  return updated;
};

export const getRequestById = (requestId: string): TimeOffRequestRecord | undefined =>
  store.requests.find((request) => request.id === requestId);

export const nextRequestId = (): string => {
  const numericIds = store.requests
    .map((request) => Number(request.id.replace('req-', '')))
    .filter((value) => !Number.isNaN(value));
  const next = numericIds.length > 0 ? Math.max(...numericIds) + 1 : 1004;
  return `req-${next}`;
};

export const markAnniversaryApplied = (employeeId: string, locationId: string): void => {
  store.anniversaryApplied.add(balanceKey(employeeId, locationId));
};

export const hasAnniversaryBeenApplied = (
  employeeId: string,
  locationId: string,
): boolean => store.anniversaryApplied.has(balanceKey(employeeId, locationId));
