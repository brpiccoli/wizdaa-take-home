import type { Balance } from '@/types';

export interface BalanceIncrease {
  employeeId: string;
  locationId: string;
  locationName: string;
  previousDays: number;
  currentDays: number;
  deltaDays: number;
}

const balanceKey = (balance: Balance): string =>
  `${balance.employeeId}:${balance.locationId}`;

export function detectBalanceIncreases(
  previous: Balance[] | undefined,
  current: Balance[] | undefined,
): BalanceIncrease[] {
  if (!previous?.length || !current?.length) {
    return [];
  }

  const previousByKey = new Map(
    previous.map((balance) => [balanceKey(balance), balance]),
  );

  const increases: BalanceIncrease[] = [];

  for (const balance of current) {
    const prior = previousByKey.get(balanceKey(balance));
    if (!prior) {
      continue;
    }

    if (balance.availableDays <= prior.availableDays) {
      continue;
    }

    increases.push({
      employeeId: balance.employeeId,
      locationId: balance.locationId,
      locationName: balance.locationName,
      previousDays: prior.availableDays,
      currentDays: balance.availableDays,
      deltaDays: balance.availableDays - prior.availableDays,
    });
  }

  return increases;
}
