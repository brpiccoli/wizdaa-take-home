import { useQueries } from '@tanstack/react-query';
import type { Meta, StoryObj } from '@storybook/react';
import { expect, userEvent, waitFor, within } from '@storybook/test';
import { delay, http, HttpResponse } from 'msw';
import { useMemo } from 'react';

import { fetchCellBalance } from '@/api/balances';
import { useBalancesBatch } from '@/api/hooks';
import { queryKeys } from '@/api/queryKeys';
import { BalanceList } from '@/features/shared/BalanceList.tsx';
import {
  aliceBalances,
  EMPLOYEE_ALICE,
  staleNycCell,
} from './fixtures.ts';
import {
  withFreshQueryClient,
  withResetHcmStore,
} from './decorators.tsx';

const meta = {
  title: 'Employee/Balances',
  component: BalanceList,
  decorators: [withResetHcmStore, withFreshQueryClient],
  args: {
    isLoading: false,
    isError: false,
  },
} satisfies Meta<typeof BalanceList>;

export default meta;

type Story = StoryObj<typeof meta>;

function ConnectedBalanceList({ employeeId }: { employeeId: string }) {
  const balancesQuery = useBalancesBatch(employeeId);

  const cellQueries = useQueries({
    queries: (balancesQuery.data ?? []).map((balance) => ({
      queryKey: queryKeys.balances.cell(employeeId, balance.locationId),
      queryFn: () => fetchCellBalance(employeeId, balance.locationId),
      enabled: Boolean(employeeId && balance.locationId),
    })),
  });

  const staleLocationIds = useMemo(() => {
    if (!balancesQuery.data?.length) {
      return [] as string[];
    }

    return balancesQuery.data
      .filter((balance, index) => {
        const cell = cellQueries[index]?.data;
        if (!cell) {
          return false;
        }

        return (
          cell.version !== balance.version || cell.availableDays !== balance.availableDays
        );
      })
      .map((balance) => balance.locationId);
  }, [balancesQuery.data, cellQueries]);

  const handleRetry = () => {
    void balancesQuery.refetch();
    cellQueries.forEach((query) => {
      void query.refetch();
    });
  };

  return (
    <BalanceList
      balances={balancesQuery.data}
      isLoading={balancesQuery.isLoading}
      isError={balancesQuery.isError}
      staleLocationIds={staleLocationIds}
      onRetry={handleRetry}
    />
  );
}

const batchHandler = (balances = aliceBalances) =>
  http.get('/api/balances/batch', ({ request }) => {
    const url = new URL(request.url);
    const employeeId = url.searchParams.get('employeeId');

    if (employeeId !== EMPLOYEE_ALICE) {
      return HttpResponse.json(
        { code: 'EMPLOYEE_NOT_FOUND', message: 'Employee not found.' },
        { status: 404 },
      );
    }

    return HttpResponse.json(balances);
  });

const cellHandlers = (nycCell: (typeof aliceBalances)[0]) => [
  http.get(`/api/balances/${EMPLOYEE_ALICE}/loc-nyc`, () => HttpResponse.json(nycCell)),
  http.get(`/api/balances/${EMPLOYEE_ALICE}/loc-sf`, () =>
    HttpResponse.json(aliceBalances[1]),
  ),
  http.get(`/api/balances/${EMPLOYEE_ALICE}/loc-london`, () =>
    HttpResponse.json(aliceBalances[2]),
  ),
];

const refreshedNycCellHandler = () => {
  let reads = 0;

  return http.get(`/api/balances/${EMPLOYEE_ALICE}/loc-nyc`, () => {
    reads += 1;
    if (reads === 1) {
      return HttpResponse.json(staleNycCell);
    }

    return HttpResponse.json(aliceBalances[0]);
  });
};

export const Loading: Story = {
  render: () => <ConnectedBalanceList employeeId={EMPLOYEE_ALICE} />,
  parameters: {
    msw: {
      handlers: [
        http.get('/api/balances/batch', async () => {
          await delay('infinite');
        }),
      ],
    },
  },
};

export const Empty: Story = {
  args: {
    balances: [],
    isLoading: false,
    isError: false,
  },
  parameters: {
    msw: {
      handlers: [],
    },
  },
};

export const Stale: Story = {
  render: () => <ConnectedBalanceList employeeId={EMPLOYEE_ALICE} />,
  parameters: {
    msw: {
      handlers: [batchHandler(), ...cellHandlers(staleNycCell)],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => {
      expect(canvas.getByTestId('balance-list-stale-banner')).toBeInTheDocument();
    });
    expect(canvas.getByTestId('balance-stale-badge')).toBeInTheDocument();
  },
};

export const Happy: Story = {
  render: () => <ConnectedBalanceList employeeId={EMPLOYEE_ALICE} />,
  parameters: {
    msw: {
      handlers: [batchHandler(), ...cellHandlers(aliceBalances[0])],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => {
      expect(canvas.getByTestId('balance-list')).toBeInTheDocument();
    });
    expect(canvas.queryByTestId('balance-list-stale-banner')).not.toBeInTheDocument();
    expect(
      within(canvas.getByTestId('balance-card-new-york-hq')).getByTestId('balance-available-days'),
    ).toHaveTextContent('12');
  },
};

export const Refreshed: Story = {
  render: () => <ConnectedBalanceList employeeId={EMPLOYEE_ALICE} />,
  parameters: {
    msw: {
      handlers: [
        batchHandler(),
        refreshedNycCellHandler(),
        http.get(`/api/balances/${EMPLOYEE_ALICE}/loc-sf`, () =>
          HttpResponse.json(aliceBalances[1]),
        ),
        http.get(`/api/balances/${EMPLOYEE_ALICE}/loc-london`, () =>
          HttpResponse.json(aliceBalances[2]),
        ),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => {
      expect(canvas.getByTestId('balance-list-stale-banner')).toBeInTheDocument();
    });

    await userEvent.click(canvas.getByTestId('balance-list-retry'));

    await waitFor(() => {
      expect(canvas.queryByTestId('balance-list-stale-banner')).not.toBeInTheDocument();
    });
    expect(canvas.queryByTestId('balance-stale-badge')).not.toBeInTheDocument();
  },
};
