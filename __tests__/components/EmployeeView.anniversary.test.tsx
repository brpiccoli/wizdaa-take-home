import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { toast } from '@/components/ui/use-toast.ts';
import { EmployeeView } from '@/features/employee/EmployeeView';
import { resetStore } from '../../mocks/hcm-simulator/index';
import { server } from '../../mocks/server';
import { createQueryWrapper } from '../utils/testUtils';

jest.mock('@/components/ui/use-toast.ts', () => ({
  toast: jest.fn(),
}));

jest.mock('../../mocks/hcm-simulator/behaviors.ts', () => ({
  ...jest.requireActual('../../mocks/hcm-simulator/behaviors.ts'),
  simulateNetworkDelay: jest.fn().mockResolvedValue(undefined),
  shouldReturnStaleRead: jest.fn().mockReturnValue(false),
}));

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
});

afterEach(() => {
  server.resetHandlers();
  resetStore();
  jest.mocked(toast).mockClear();
});

afterAll(() => {
  server.close();
});

describe('EmployeeView anniversary toast', () => {
  it('shows a toast when refreshed batch balances increase', async () => {
    const user = userEvent.setup();
    const Wrapper = createQueryWrapper();

    render(
      <MemoryRouter initialEntries={['/employee/emp-alice']}>
        <Routes>
          <Route path="/employee/:employeeId" element={<EmployeeView />} />
        </Routes>
      </MemoryRouter>,
      { wrapper: Wrapper },
    );

    await waitFor(() => {
      expect(screen.getByTestId('balance-list')).toBeInTheDocument();
    });

    await fetch('/api/simulate/anniversary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        employeeId: 'emp-alice',
        locationId: 'loc-nyc',
        bonusDays: 5,
      }),
    });

    await user.click(screen.getByTestId('employee-refresh-balances'));

    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Work anniversary bonus',
          description: expect.stringContaining('+5 days'),
        }),
      );
    });
  });
});
