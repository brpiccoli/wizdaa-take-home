import { Link, Navigate, Route, Routes } from 'react-router-dom';

import { EmployeeView } from '@/features/employee/EmployeeView.tsx';
import { ManagerView } from '@/features/manager/ManagerView.tsx';

function HomePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6" data-testid="home-page">
      <h1 className="text-3xl font-bold text-slate-900">ExampleHR Time Off</h1>
      <p className="text-slate-600">
        Explore employee self-service and manager approval flows backed by the mock HCM API.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          to="/employee/emp-alice"
          data-testid="nav-employee-alice"
        >
          Employee (Alice)
        </Link>
        <Link
          className="rounded-md border border-slate-200 px-4 py-2 text-sm font-medium hover:bg-slate-50"
          to="/employee/emp-bob"
          data-testid="nav-employee-bob"
        >
          Employee (Bob)
        </Link>
        <Link
          className="rounded-md border border-slate-200 px-4 py-2 text-sm font-medium hover:bg-slate-50"
          to="/manager"
          data-testid="nav-manager"
        >
          Manager dashboard
        </Link>
      </div>
    </div>
  );
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/employee/:employeeId" element={<EmployeeView />} />
      <Route path="/manager" element={<ManagerView />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
