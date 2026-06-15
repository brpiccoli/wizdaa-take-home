import type { Meta, StoryObj } from '@storybook/react';
import { expect, screen, userEvent, waitFor, within } from '@storybook/test';
import { http, HttpResponse } from 'msw';

import { ManagerView } from '@/features/manager/ManagerView.tsx';
import type { TimeOffRequest } from '@/types';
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
      handlers: [
        pendingListHandler([pendingBobRequest]),
        http.get(
          `/api/balances/${pendingBobRequest.employeeId}/${pendingBobRequest.locationId}`,
          () => HttpResponse.json(bobNycBalance),
        ),
        http.patch(`/api/requests/${pendingBobRequest.id}`, () =>
          HttpResponse.json({
            ...pendingBobRequest,
            status: 'approved',
            updatedAt: new Date().toISOString(),
          }),
        ),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => {
      expect(canvas.getByTestId('manager-pending-table')).toBeInTheDocument();
    });

    const table = within(canvas.getByTestId('manager-pending-table'));
    await userEvent.click(table.getByTestId(`manager-approve-${pendingBobRequest.id}`));
    await waitFor(() => {
      expect(screen.getByTestId('manager-confirm-dialog')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByTestId('manager-confirm-submit'));

    await waitFor(() => {
      expect(canvas.getByTestId('manager-pending-empty')).toBeInTheDocument();
    });
  },
};

export const InsufficientBalance: Story = {
  parameters: {
    msw: {
      handlers: [
        pendingListHandler([pendingBobRequest]),
        http.get(
          `/api/balances/${pendingBobRequest.employeeId}/${pendingBobRequest.locationId}`,
          () => HttpResponse.json(bobNycLowBalance),
        ),
        http.patch(`/api/requests/${pendingBobRequest.id}`, () =>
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
      expect(canvas.getByTestId('manager-pending-table')).toBeInTheDocument();
    });

    const table = within(canvas.getByTestId('manager-pending-table'));
    await userEvent.click(table.getByTestId(`manager-approve-${pendingBobRequest.id}`));
    await waitFor(() => {
      expect(screen.getByTestId('manager-confirm-dialog')).toBeInTheDocument();
    });
    await userEvent.click(screen.getByTestId('manager-confirm-submit'));

    await waitFor(() => {
      expect(table.getByTestId(`manager-request-row-${pendingBobRequest.id}`)).toBeInTheDocument();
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
