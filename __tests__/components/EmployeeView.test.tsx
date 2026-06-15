import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { EmployeeView } from '@/features/employee/EmployeeView';
import { resetStore } from '../../mocks/hcm-simulator/index';
import { server } from '../../mocks/server';
import { createQueryWrapper } from '../utils/testUtils';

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
});

afterAll(() => {
  server.close();
});

describe('EmployeeView', () => {
  it('renders balances for the employee route', async () => {
    const Wrapper = createQueryWrapper();

    render(
      <MemoryRouter initialEntries={['/employee/emp-alice']}>
        <Routes>
          <Route path="/employee/:employeeId" element={<EmployeeView />} />
        </Routes>
      </MemoryRouter>,
      { wrapper: Wrapper },
    );

    expect(screen.getByTestId('employee-view')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId('balance-list')).toBeInTheDocument();
    });

    expect(screen.getByTestId('balance-card-new-york-hq')).toBeInTheDocument();
    expect(screen.getByTestId('balance-card-san-francisco')).toBeInTheDocument();
    expect(screen.getAllByTestId('balance-available-days').length).toBe(3);
  });
});
