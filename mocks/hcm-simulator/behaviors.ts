import type { BalanceRecord, BehaviorContext } from './types.ts';

const SILENT_FAILURE_RATE = 0.1;
const STALE_READ_RATE = 1 / 20;
const MIN_DELAY_MS = 100;
const MAX_DELAY_MS = 2000;
const DEFAULT_ANNIVERSARY_BONUS_DAYS = 5;

export const simulateNetworkDelay = async (): Promise<void> => {
  const delayMs =
    MIN_DELAY_MS + Math.floor(Math.random() * (MAX_DELAY_MS - MIN_DELAY_MS + 1));
  await new Promise((resolve) => {
    setTimeout(resolve, delayMs);
  });
};

export const shouldSilentFail = (): boolean => Math.random() < SILENT_FAILURE_RATE;

export const shouldReturnStaleRead = (): boolean => Math.random() < STALE_READ_RATE;

export const getStaleBalance = (balance: BalanceRecord): BalanceRecord => {
  const staleDays = Math.max(0, balance.availableDays - 1);
  const staleVersion = Math.max(1, balance.version - 1);
  const staleUpdatedAt = new Date(Date.now() - 1000 * 60 * 45).toISOString();

  return {
    ...balance,
    availableDays: staleDays,
    version: staleVersion,
    updatedAt: staleUpdatedAt,
  };
};

export const hasInsufficientBalance = (
  balance: BalanceRecord | undefined,
  daysRequested: number,
): boolean => {
  if (!balance) {
    return true;
  }

  return balance.availableDays < daysRequested;
};

export const insufficientBalanceError = () => ({
  status: 409,
  code: 'INSUFFICIENT_BALANCE',
  message:
    'Insufficient time-off balance for the selected location. Reduce the number of days or choose another location.',
});

export const notFoundBalanceError = (employeeId: string, locationId: string) => ({
  status: 404,
  code: 'BALANCE_NOT_FOUND',
  message: `No time-off balance found for employee "${employeeId}" at location "${locationId}".`,
});

export const notFoundRequestError = (requestId: string) => ({
  status: 404,
  code: 'REQUEST_NOT_FOUND',
  message: `Time-off request "${requestId}" was not found.`,
});

export const invalidRequestError = (message: string) => ({
  status: 422,
  code: 'INVALID_REQUEST',
  message,
});

export const conflictError = (message: string) => ({
  status: 409,
  code: 'HCM_CONFLICT',
  message,
});

export const getAnniversaryBonusDays = (bonusDays?: number): number =>
  bonusDays && bonusDays > 0 ? bonusDays : DEFAULT_ANNIVERSARY_BONUS_DAYS;

export const applyAnniversaryBonus = (
  balance: BalanceRecord,
  bonusDays: number,
): BalanceRecord => ({
  ...balance,
  availableDays: balance.availableDays + bonusDays,
  version: balance.version + 1,
  updatedAt: new Date().toISOString(),
});

export const deductBalance = (
  balance: BalanceRecord,
  days: number,
): BalanceRecord => ({
  ...balance,
  availableDays: Math.max(0, balance.availableDays - days),
  version: balance.version + 1,
  updatedAt: new Date().toISOString(),
});

export const logBehavior = (context: BehaviorContext): void => {
  void context;
  // Reserved for debugging in Storybook or tests.
};
