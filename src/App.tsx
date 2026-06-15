import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Link, useLocation } from 'react-router-dom';

import { Toaster } from '@/components/ui/toaster.tsx';
import { AppRouter } from '@/routes/AppRouter.tsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

function AppNav() {
  const location = useLocation();

  const linkClass = (path: string) =>
    `text-sm font-medium ${location.pathname.startsWith(path) ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'}`;

  return (
    <nav className="border-b border-slate-200 bg-white" data-testid="app-nav">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-6 py-4">
        <Link to="/" className="text-sm font-semibold text-slate-900" data-testid="nav-home">
          ExampleHR
        </Link>
        <Link to="/employee/emp-alice" className={linkClass('/employee')} data-testid="nav-employee">
          Employee
        </Link>
        <Link to="/manager" className={linkClass('/manager')} data-testid="nav-manager-link">
          Manager
        </Link>
      </div>
    </nav>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <AppNav />
        <main>
          <AppRouter />
        </main>
      </div>
      <Toaster />
    </QueryClientProvider>
  );
}
