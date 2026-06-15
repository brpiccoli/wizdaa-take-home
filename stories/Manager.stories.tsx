import type { Meta, StoryObj } from '@storybook/react';
import { expect, userEvent, waitFor, within } from '@storybook/test';
import { http, HttpResponse } from 'msw';

import { ManagerView } from '@/features/manager/ManagerView.tsx';
import type { Balance, TimeOffRequest } from '@/types';
import {
  bobNycBalance,
  bobNycLowBalance,
  pendingBobRequest,
  pendingCarolRequest,
} from './fixtures.ts';
import {
  withFreshQueryClient,
  withResetHcmStore,
} from './decorators.tsx';

const meta = {
  title: 'Manager/Approvals',
  component: ManagerView,
  decorators: [withResetHcmStore, withFreshQueryClient],
} satisfies Meta<typeof ManagerView>;

export default meta;

type Story = StoryObj<typeof meta>;

const pendingListHandler = (requests: TimeOffRequest[]) =>
  http.get('/api/requests', ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status');

    if (status === 'pending') {
      return HttpResponse.json(requests);
    }

    return HttpResponse.json([]);
  });

const createApprovalHandlers = (
  initialPending: TimeOffRequest[],
  balance: Balance,
  patchResult: 'approve' | 'insufficient-balance',
) => {
  let pendingRequests = [...initialPending];

  return [
    http.get('/api/requests', ({ request }) => {
      const url = new URL(request.url);
      const status = url.searchParams.get('status');

      if (status === 'pending') {
        return HttpResponse.json(pendingRequests);
      }

      return HttpResponse.json([]);
    }),
    http.get(
      `/api/balances/${balance.employeeId}/${balance.locationId}`,
      () => HttpResponse.json(balance),
    ),
    http.patch(`/api/requests/:requestId`, ({ params }) => {
      const requestId = params.requestId as string;
      const request = pendingRequests.find((item) => item.id === requestId);

      if (patchResult === 'insufficient-balance') {
        return HttpResponse.json(
          {
            code: 'INSUFFICIENT_BALANCE',
            message:
              'Insufficient time-off balance for the selected location. Reduce the number of days or choose another location.',
          },
          { status: 409 },
        );
      }

      pendingRequests = pendingRequests.filter((item) => item.id !== requestId);

      return HttpResponse.json({
        ...(request ?? pendingBobRequest),
        status: 'approved',
        updatedAt: new Date().toISOString(),
      });
    }),
  ];
};

const getConfirmDialog = () => within(document.body);

export const PendingList: Story = {
  parameters: {
    msw: {
      handlers: [
        pendingListHandler([pendingBobRequest, pendingCarolRequest]),
        http.get('/api/balances/:employeeId/:locationId', ({ params }) => {
          if (params.employeeId === pendingBobRequest.employeeId) {
            return HttpResponse.json(bobNycBalance);
          }

          return HttpResponse.json({
            employeeId: pendingCarolRequest.employeeId,
            locationId: pendingCarolRequest.locationId,
            locationName: pendingCarolRequest.locationName,
            availableDays: 15,
            version: 5,
            updatedAt: '2026-06-14T10:00:00.000Z',
          });
        }),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => {
      expect(canvas.getByTestId('manager-pending-table')).toBeInTheDocument();
    });
    expect(canvas.getByTestId(`manager-request-row-${pendingBobRequest.id}`)).toBeInTheDocument();
    expect(canvas.getByTestId(`manager-request-row-${pendingCarolRequest.id}`)).toBeInTheDocument();
  },
};

export const ApproveWithBalance: Story = {
  parameters: {
    msw: {
      handlers: createApprovalHandlers([pendingBobRequest], bobNycBalance, 'approve'),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const dialog = getConfirmDialog();

    await waitFor(() => {
      expect(canvas.getByTestId('manager-pending-table')).toBeInTheDocument();
    });

    const table = within(canvas.getByTestId('manager-pending-table'));
    await userEvent.click(table.getByTestId(`manager-approve-${pendingBobRequest.id}`));
    await waitFor(() => {
      expect(dialog.getByTestId('manager-confirm-dialog')).toBeInTheDocument();
    });
    await userEvent.click(dialog.getByTestId('manager-confirm-submit'));

    await waitFor(() => {
      expect(canvas.getByTestId('manager-pending-empty')).toBeInTheDocument();
    });
  },
};

export const InsufficientBalance: Story = {
  parameters: {
    msw: {
      handlers: createApprovalHandlers(
        [pendingBobRequest],
        bobNycLowBalance,
        'insufficient-balance',
      ),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const dialog = getConfirmDialog();

    await waitFor(() => {
      expect(canvas.getByTestId('manager-pending-table')).toBeInTheDocument();
    });

    const table = within(canvas.getByTestId('manager-pending-table'));
    await userEvent.click(table.getByTestId(`manager-approve-${pendingBobRequest.id}`));
    await waitFor(() => {
      expect(dialog.getByTestId('manager-confirm-dialog')).toBeInTheDocument();
    });
    await userEvent.click(dialog.getByTestId('manager-confirm-submit'));

    await waitFor(() => {
      expect(canvas.getByTestId('manager-pending-table')).toBeInTheDocument();
      expect(canvas.getByTestId(`manager-request-row-${pendingBobRequest.id}`)).toBeInTheDocument();
    });
  },
};

export const Empty: Story = {
  parameters: {
    msw: {
      handlers: [pendingListHandler([])],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => {
      expect(canvas.getByTestId('manager-pending-empty')).toBeInTheDocument();
    });
  },
};
