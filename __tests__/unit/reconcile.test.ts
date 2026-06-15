import { detectBalanceIncreases } from '@/lib/reconcile';
import type { Balance } from '@/types';

const balance = (
  employeeId: string,
  locationId: string,
  locationName: string,
  availableDays: number,
): Balance => ({
  employeeId,
  locationId,
  locationName,
  availableDays,
  version: 1,
  updatedAt: '2026-01-01T00:00:00.000Z',
});

describe('detectBalanceIncreases', () => {
  it('returns empty when previous or current is missing', () => {
    const current = [balance('emp-alice', 'loc-nyc', 'New York HQ', 12)];

    expect(detectBalanceIncreases(undefined, current)).toEqual([]);
    expect(detectBalanceIncreases(current, undefined)).toEqual([]);
    expect(detectBalanceIncreases([], current)).toEqual([]);
  });

  it('detects increases for matching employee and location keys', () => {
    const previous = [
      balance('emp-alice', 'loc-nyc', 'New York HQ', 12),
      balance('emp-alice', 'loc-sf', 'San Francisco', 8),
    ];
    const current = [
      balance('emp-alice', 'loc-nyc', 'New York HQ', 17),
      balance('emp-alice', 'loc-sf', 'San Francisco', 8),
    ];

    expect(detectBalanceIncreases(previous, current)).toEqual([
      {
        employeeId: 'emp-alice',
        locationId: 'loc-nyc',
        locationName: 'New York HQ',
        previousDays: 12,
        currentDays: 17,
        deltaDays: 5,
      },
    ]);
  });

  it('ignores decreases and new locations without a prior snapshot', () => {
    const previous = [balance('emp-alice', 'loc-nyc', 'New York HQ', 12)];
    const current = [
      balance('emp-alice', 'loc-nyc', 'New York HQ', 10),
      balance('emp-alice', 'loc-london', 'London', 5),
    ];

    expect(detectBalanceIncreases(previous, current)).toEqual([]);
  });
});
