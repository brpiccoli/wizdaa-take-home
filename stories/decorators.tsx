import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Decorator } from '@storybook/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { Toaster } from '@/components/ui/toaster.tsx';
import { resetStore } from '../mocks/hcm-simulator/index.ts';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

export const withFreshQueryClient: Decorator = (Story) => {
  const queryClient = createQueryClient();

  return (
    <QueryClientProvider client={queryClient}>
      <Story />
    </QueryClientProvider>
  );
};

export const withResetHcmStore: Decorator = (Story) => {
  resetStore();
  return <Story />;
};

export const withToaster: Decorator = (Story) => (
  <>
    <Story />
    <Toaster />
  </>
);

export function withMemoryRouter(
  initialEntry: string,
  path = initialEntry,
): Decorator {
  return (Story) => (
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path={path} element={<Story />} />
      </Routes>
    </MemoryRouter>
  );
}
