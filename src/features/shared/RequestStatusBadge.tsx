import { Badge } from '@/components/ui/badge.tsx';
import type { RequestStatus } from '@/types';

const statusVariant: Record<
  RequestStatus,
  'secondary' | 'warning' | 'success' | 'destructive'
> = {
  pending: 'warning',
  approved: 'success',
  denied: 'destructive',
};

const statusLabel: Record<RequestStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  denied: 'Denied',
};

export interface RequestStatusBadgeProps {
  status: RequestStatus;
}

export function RequestStatusBadge({ status }: RequestStatusBadgeProps) {
  return (
    <Badge variant={statusVariant[status]} data-testid={`request-status-${status}`}>
      {statusLabel[status]}
    </Badge>
  );
}
