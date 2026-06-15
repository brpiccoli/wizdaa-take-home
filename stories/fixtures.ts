import type { Balance, TimeOffRequest } from '@/types';

export const EMPLOYEE_ALICE = 'emp-alice';
export const EMPLOYEE_BOB = 'emp-bob';

export const aliceBalances: Balance[] = [
  {
    employeeId: EMPLOYEE_ALICE,
    locationId: 'loc-nyc',
    locationName: 'New York HQ',
    availableDays: 12,
    version: 3,
    updatedAt: '2026-06-10T12:00:00.000Z',
  },
  {
    employeeId: EMPLOYEE_ALICE,
    locationId: 'loc-sf',
    locationName: 'San Francisco',
    availableDays: 8,
    version: 2,
    updatedAt: '2026-06-10T12:00:00.000Z',
  },
  {
    employeeId: EMPLOYEE_ALICE,
    locationId: 'loc-london',
    locationName: 'London',
    availableDays: 5,
    version: 1,
    updatedAt: '2026-06-10T12:00:00.000Z',
  },
];

export const staleNycCell: Balance = {
  ...aliceBalances[0],
  availableDays: 11,
  version: 2,
  updatedAt: '2026-06-10T10:00:00.000Z',
};

export const pendingBobRequest: TimeOffRequest = {
  id: 'req-1001',
  employeeId: EMPLOYEE_BOB,
  employeeName: 'Bob Martinez',
  locationId: 'loc-nyc',
  locationName: 'New York HQ',
  startDate: '2026-07-01',
  endDate: '2026-07-03',
  days: 3,
  status: 'pending',
  createdAt: '2026-06-14T10:00:00.000Z',
  updatedAt: '2026-06-14T10:00:00.000Z',
};

export const pendingCarolRequest: TimeOffRequest = {
  id: 'req-1002',
  employeeId: 'emp-carol',
  employeeName: 'Carol Williams',
  locationId: 'loc-london',
  locationName: 'London',
  startDate: '2026-08-11',
  endDate: '2026-08-15',
  days: 5,
  status: 'pending',
  createdAt: '2026-06-14T09:00:00.000Z',
  updatedAt: '2026-06-14T09:00:00.000Z',
};

export const bobNycBalance: Balance = {
  employeeId: EMPLOYEE_BOB,
  locationId: 'loc-nyc',
  locationName: 'New York HQ',
  availableDays: 3,
  version: 4,
  updatedAt: '2026-06-14T10:00:00.000Z',
};

export const bobNycLowBalance: Balance = {
  ...bobNycBalance,
  availableDays: 1,
  version: 5,
};
