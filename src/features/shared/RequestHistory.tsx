import { Skeleton } from '@/components/ui/skeleton.tsx';
import { RequestStatusBadge } from '@/features/shared/RequestStatusBadge.tsx';
import type { TimeOffRequest } from '@/types';

export interface RequestHistoryProps {
  requests?: TimeOffRequest[];
  isLoading: boolean;
  isError: boolean;
}

const formatDate = (value: string) => {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

export function RequestHistory({ requests, isLoading, isError }: RequestHistoryProps) {
  if (isLoading) {
    return (
      <div className="space-y-3" data-testid="request-history-loading">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  if (isError) {
    return (
      <p className="text-sm text-red-600" data-testid="request-history-error">
        Unable to load request history.
      </p>
    );
  }

  if (!requests?.length) {
    return (
      <p className="text-sm text-slate-500" data-testid="request-history-empty">
        No time-off requests yet.
      </p>
    );
  }

  return (
    <ul className="space-y-3" data-testid="request-history">
      {requests.map((request) => (
        <li
          key={request.id}
          className="rounded-lg border border-slate-200 bg-white p-4"
          data-testid={`request-history-item-${request.id}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-medium">{request.locationName}</p>
              <p className="text-sm text-slate-500">
                {formatDate(request.startDate)} – {formatDate(request.endDate)} · {request.days} days
              </p>
            </div>
            <RequestStatusBadge status={request.status} />
          </div>
        </li>
      ))}
    </ul>
  );
}
