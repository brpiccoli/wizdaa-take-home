import {
  getBatchBalances,
  resetStore,
  submitRequest,
  triggerAnniversary,
} from '../../mocks/hcm-simulator/index';
import { getStore, getBalanceRecord } from '../../mocks/hcm-simulator/store';

jest.mock('../../mocks/hcm-simulator/behaviors.ts', () => ({
  ...jest.requireActual('../../mocks/hcm-simulator/behaviors.ts'),
  simulateNetworkDelay: jest.fn().mockResolvedValue(undefined),
}));

describe('HCM simulator', () => {
  beforeEach(() => {
    resetStore();
    jest.spyOn(Math, 'random').mockReturnValue(0.5);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('resetStore restores seeded balances and requests', async () => {
    await submitRequest({
      employeeId: 'emp-alice',
      locationId: 'loc-nyc',
      startDate: '2026-09-01',
      endDate: '2026-09-02',
      days: 1,
    });

    expect(getStore().requests.some((request) => request.status === 'pending')).toBe(
      true,
    );

    resetStore();

    const batch = await getBatchBalances('emp-alice');
    expect(batch.data).toHaveLength(3);
    expect(getStore().requests.filter((request) => request.status === 'pending')).toHaveLength(
      3,
    );
  });

  it('triggerAnniversary applies bonus days once per employee and location', async () => {
    const before = getBalanceRecord('emp-alice', 'loc-nyc');
    expect(before?.availableDays).toBe(12);

    const first = await triggerAnniversary({
      employeeId: 'emp-alice',
      locationId: 'loc-nyc',
      bonusDays: 5,
    });

    expect(first.error).toBeUndefined();
    expect(first.data?.[0].availableDays).toBe(17);

    const second = await triggerAnniversary({
      employeeId: 'emp-alice',
      locationId: 'loc-nyc',
    });

    expect(second.error?.status).toBe(409);
    expect(second.error?.code).toBe('HCM_CONFLICT');
  });

  it('submitRequest returns insufficient balance when days exceed availability', async () => {
    const result = await submitRequest({
      employeeId: 'emp-bob',
      locationId: 'loc-nyc',
      startDate: '2026-09-01',
      endDate: '2026-09-05',
      days: 10,
    });

    expect(result.error?.status).toBe(409);
    expect(result.error?.code).toBe('INSUFFICIENT_BALANCE');
    expect(getBalanceRecord('emp-bob', 'loc-nyc')?.availableDays).toBe(3);
  });

  it('submitRequest silent failure returns data without persisting the request', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);

    const pendingBefore = getStore().requests.length;

    const result = await submitRequest({
      employeeId: 'emp-alice',
      locationId: 'loc-sf',
      startDate: '2026-10-01',
      endDate: '2026-10-02',
      days: 1,
    });

    expect(result.data?.status).toBe('pending');
    expect(result.silentFailure).toBe(true);
    expect(getStore().requests).toHaveLength(pendingBefore);
  });
});
