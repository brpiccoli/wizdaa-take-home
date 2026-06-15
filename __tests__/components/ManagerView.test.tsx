import { render, screen, waitFor, within } from '@testing-library/react';

import { ManagerView } from '@/features/manager/ManagerView';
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

describe('ManagerView', () => {
  it('renders pending requests table', async () => {
    const Wrapper = createQueryWrapper();

    render(<ManagerView />, { wrapper: Wrapper });

    expect(screen.getByTestId('manager-view')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId('manager-pending-table')).toBeInTheDocument();
      expect(screen.getByTestId('manager-pending-cards')).toBeInTheDocument();
    });

    expect(within(screen.getByTestId('manager-pending-table')).getByText('Bob Martinez')).toBeInTheDocument();
    expect(within(screen.getByTestId('manager-pending-cards')).getByText('Carol Williams')).toBeInTheDocument();
    expect(screen.getByTestId('manager-request-row-req-1001')).toBeInTheDocument();
    expect(screen.getByTestId('manager-request-card-req-1001')).toBeInTheDocument();
  });
});
