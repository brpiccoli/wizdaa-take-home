import type { Meta, StoryObj } from '@storybook/react';
import { expect, userEvent, waitFor, within } from '@storybook/test';
import { delay, http, HttpResponse } from 'msw';
import { useMemo, useState } from 'react';

import { useBalancesBatch, useEmployeeRequests, useSubmitTimeOffRequest } from '@/api/hooks';
import { BalanceList } from '@/features/shared/BalanceList.tsx';
import { RequestForm } from '@/features/shared/RequestForm.tsx';
import type { TimeOffRequest } from '@/types';
import {
  aliceBalances,
  EMPLOYEE_ALICE,
} from './fixtures.ts';
import {
  withFreshQueryClient,
  withResetHcmStore,
} from './decorators.tsx';

const meta = {
  title: 'Employee/RequestForm',
  component: RequestForm,
  decorators: [withResetHcmStore, withFreshQueryClient],
  args: {
    employeeId: EMPLOYEE_ALICE,
    locations: aliceBalances,
    isSubmitting: false,
    onSubmit: () => undefined,
  },
} satisfies Meta<typeof RequestForm>;

export default meta;

type Story = StoryObj<typeof meta>;

function EmployeeRequestPanel() {
  const employeeId = EMPLOYEE_ALICE;
  const [submitError, setSubmitError] = useState<string | null>(null);

  const balancesQuery = useBalancesBatch(employeeId);
  const requestsQuery = useEmployeeRequests(employeeId);
  const submitMutation = useSubmitTimeOffRequest(employeeId);

  const optimisticLocationId = useMemo(() => {
    if (!submitMutation.isPending) {
      return null;
    }

    return submitMutation.variables?.locationId ?? null;
  }, [submitMutation.isPending, submitMutation.variables?.locationId]);

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4">
      <BalanceList
        balances={balancesQuery.data}
        isLoading={balancesQuery.isLoading}
        isError={balancesQuery.isError}
        optimisticLocationId={optimisticLocationId}
        onRetry={() => void balancesQuery.refetch()}
      />
      <RequestForm
        employeeId={employeeId}
        locations={balancesQuery.data ?? []}
        isSubmitting={submitMutation.isPending}
        errorMessage={submitError}
        onSubmit={(values) => {
          setSubmitError(null);
          submitMutation.mutate(
            {
              employeeId,
              locationId: values.locationId,
              startDate: values.startDate,
              endDate: values.endDate,
              days: values.days,
            },
            {
              onError: (error) => {
                setSubmitError(
                  error instanceof Error ? error.message : 'Submission failed.',
                );
              },
            },
          );
        }}
      />
      <div data-testid="request-history-count" className="text-sm text-slate-500">
        History items: {requestsQuery.data?.length ?? 0}
      </div>
    </div>
  );
}

const listHandlers = [
  http.get('/api/balances/batch', () => HttpResponse.json(aliceBalances)),
  http.get('/api/requests', ({ request }) => {
    const url = new URL(request.url);
    const employeeId = url.searchParams.get('employeeId');

    if (employeeId === EMPLOYEE_ALICE) {
      return HttpResponse.json([
        {
          id: 'req-0999',
          employeeId: EMPLOYEE_ALICE,
          employeeName: 'Alice Chen',
          locationId: 'loc-nyc',
          locationName: 'New York HQ',
          startDate: '2026-05-01',
          endDate: '2026-05-02',
          days: 2,
          status: 'approved',
          createdAt: '2026-05-01T12:00:00.000Z',
          updatedAt: '2026-05-02T12:00:00.000Z',
        } satisfies TimeOffRequest,
      ]);
    }

    return HttpResponse.json([]);
  }),
];

async function fillAndSubmit(canvas: ReturnType<typeof within>) {
  await waitFor(() => {
    expect(canvas.getByTestId('balance-list')).toBeInTheDocument();
  });
  await waitFor(() => {
    expect(canvas.getByTestId('request-form')).toBeInTheDocument();
  });
  await waitFor(() => {
    expect(canvas.getByTestId('request-form-submit')).not.toBeDisabled();
  });

  await userEvent.type(canvas.getByTestId('request-form-start-date'), '2026-06-15');
  await userEvent.type(canvas.getByTestId('request-form-end-date'), '2026-06-15');
  await userEvent.click(canvas.getByTestId('request-form-submit'));
}

function nycAvailableDays(canvas: ReturnType<typeof within>) {
  return within(canvas.getByTestId('balance-card-new-york-hq')).getByTestId(
    'balance-available-days',
  );
}

export const OptimisticPending: Story = {
  render: () => <EmployeeRequestPanel />,
  parameters: {
    msw: {
      handlers: [
        ...listHandlers,
        http.post('/api/requests', async () => {
          await delay('infinite');
        }),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await fillAndSubmit(canvas);

    await waitFor(() => {
      expect(canvas.getByTestId('balance-optimistic-overlay')).toBeInTheDocument();
    });
    expect(canvas.getByTestId('request-form-submit')).toHaveTextContent(/Submitting/);
  },
};

export const OptimisticRolledBack: Story = {
  render: () => <EmployeeRequestPanel />,
  parameters: {
    msw: {
      handlers: [
        ...listHandlers,
        http.post('/api/requests', () =>
          HttpResponse.json(
            {
              code: 'INSUFFICIENT_BALANCE',
              message:
                'Insufficient time-off balance for the selected location. Reduce the number of days or choose another location.',
            },
            { status: 409 },
          ),
        ),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => {
      expect(nycAvailableDays(canvas)).toHaveTextContent('12');
    });

    await fillAndSubmit(canvas);

    await waitFor(() => {
      expect(canvas.getByTestId('request-form-error')).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(nycAvailableDays(canvas)).toHaveTextContent('12');
    });
    expect(canvas.queryByTestId('balance-optimistic-overlay')).not.toBeInTheDocument();
  },
};

export const HcmRejected: Story = {
  render: () => <EmployeeRequestPanel />,
  parameters: {
    msw: {
      handlers: [
        ...listHandlers,
        http.post('/api/requests', () =>
          HttpResponse.json(
            {
              code: 'INVALID_REQUEST',
              message: 'Field "days" must be a positive number.',
            },
            { status: 422 },
          ),
        ),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await fillAndSubmit(canvas);

    await waitFor(() => {
      expect(canvas.getByTestId('request-form-error')).toHaveTextContent(
        'Field "days" must be a positive number.',
      );
    });
  },
};

export const HcmSilentlyWrong: Story = {
  render: () => <EmployeeRequestPanel />,
  parameters: {
    msw: {
      handlers: [
        ...listHandlers,
        http.post('/api/requests', async ({ request }) => {
          const body = (await request.json()) as {
            employeeId: string;
            locationId: string;
            startDate: string;
            endDate: string;
            days: number;
          };

          const now = new Date().toISOString();

          return HttpResponse.json(
            {
              id: 'req-silent-ghost',
              employeeId: body.employeeId,
              employeeName: 'Alice Chen',
              locationId: body.locationId,
              locationName: 'New York HQ',
              startDate: body.startDate,
              endDate: body.endDate,
              days: body.days,
              status: 'pending',
              createdAt: now,
              updatedAt: now,
            } satisfies TimeOffRequest,
            { status: 201 },
          );
        }),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await fillAndSubmit(canvas);

    await waitFor(() => {
      expect(canvas.queryByTestId('balance-optimistic-overlay')).not.toBeInTheDocument();
    });

    await waitFor(() => {
      expect(nycAvailableDays(canvas)).toHaveTextContent('12');
    });
    expect(canvas.getByTestId('request-history-count')).toHaveTextContent('History items: 1');
  },
};
