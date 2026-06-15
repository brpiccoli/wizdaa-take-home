import { queryKeys } from '@/api/queryKeys';

describe('queryKeys', () => {
  it('builds stable balance batch and cell keys', () => {
    expect(queryKeys.balances.all).toEqual(['balances']);
    expect(queryKeys.balances.batch('emp-alice')).toEqual([
      'balances',
      'batch',
      'emp-alice',
    ]);
    expect(queryKeys.balances.cell('emp-alice', 'loc-nyc')).toEqual([
      'balances',
      'cell',
      'emp-alice',
      'loc-nyc',
    ]);
  });

  it('embeds request filters in list keys', () => {
    expect(queryKeys.requests.list({ status: 'pending' })).toEqual([
      'requests',
      'list',
      { status: 'pending' },
    ]);
    expect(queryKeys.requests.list({ employeeId: 'emp-alice' })).toEqual([
      'requests',
      'list',
      { employeeId: 'emp-alice' },
    ]);
    expect(queryKeys.requests.list()).toEqual(['requests', 'list', {}]);
  });
});
