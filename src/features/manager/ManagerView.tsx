import { ChevronDown, ChevronRight } from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';

import {
  useApproveRequest,
  useBalanceCell,
  useDenyRequest,
  usePendingRequests,
} from '@/api/hooks';
import { Button } from '@/components/ui/button.tsx';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog.tsx';
import { Skeleton } from '@/components/ui/skeleton.tsx';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table.tsx';
import { BalanceCard } from '@/features/shared/BalanceCard.tsx';
import { RequestStatusBadge } from '@/features/shared/RequestStatusBadge.tsx';
import type { TimeOffRequest } from '@/types';

type PendingAction = {
  request: TimeOffRequest;
  status: 'approved' | 'denied';
};

function ExpandedBalanceContent({ request }: { request: TimeOffRequest }) {
  const cellQuery = useBalanceCell(request.employeeId, request.locationId);

  if (cellQuery.isLoading) {
    return (
      <Skeleton
        className="h-28 w-full max-w-sm"
        data-testid={`manager-row-expanded-loading-${request.id}`}
      />
    );
  }

  if (cellQuery.isError || !cellQuery.data) {
    return (
      <p className="text-sm text-red-600" data-testid={`manager-row-expanded-error-${request.id}`}>
        Could not load live balance for this location.
      </p>
    );
  }

  return (
    <div data-testid={`manager-row-expanded-${request.id}`}>
      <p className="mb-2 text-sm font-medium text-slate-700">Real-time balance</p>
      <BalanceCard
        locationName={cellQuery.data.locationName}
        availableDays={cellQuery.data.availableDays}
      />
    </div>
  );
}

function ExpandedBalanceRow({ request }: { request: TimeOffRequest }) {
  return (
    <TableRow>
      <TableCell colSpan={7}>
        <div className="max-w-sm py-2">
          <ExpandedBalanceContent request={request} />
        </div>
      </TableCell>
    </TableRow>
  );
}

type RequestRowActionsProps = {
  request: TimeOffRequest;
  onApprove: () => void;
  onDeny: () => void;
};

function RequestRowActions({ request, onApprove, onDeny }: RequestRowActionsProps) {
  return (
    <>
      <Button size="sm" onClick={onApprove} data-testid={`manager-approve-${request.id}`}>
        Approve
      </Button>
      <Button
        size="sm"
        variant="destructive"
        onClick={onDeny}
        data-testid={`manager-deny-${request.id}`}
      >
        Deny
      </Button>
    </>
  );
}

type ExpandToggleProps = {
  requestId: string;
  isExpanded: boolean;
  onToggle: () => void;
};

function ExpandToggle({ requestId, isExpanded, onToggle }: ExpandToggleProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={isExpanded ? 'Collapse row' : 'Expand row'}
      onClick={onToggle}
      data-testid={`manager-expand-${requestId}`}
    >
      {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
    </Button>
  );
}

export function ManagerView() {
  const pendingQuery = usePendingRequests();
  const approveMutation = useApproveRequest();
  const denyMutation = useDenyRequest();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);

  const sortedRequests = useMemo(
    () =>
      [...(pendingQuery.data ?? [])].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
    [pendingQuery.data],
  );

  const isSaving = approveMutation.isPending || denyMutation.isPending;

  const confirmAction = () => {
    if (!pendingAction) {
      return;
    }

    if (pendingAction.status === 'approved') {
      approveMutation.mutate(
        {
          requestId: pendingAction.request.id,
          employeeId: pendingAction.request.employeeId,
          locationId: pendingAction.request.locationId,
          days: pendingAction.request.days,
        },
        { onSettled: () => setPendingAction(null) },
      );
      return;
    }

    denyMutation.mutate(
      {
        requestId: pendingAction.request.id,
        employeeId: pendingAction.request.employeeId,
      },
      { onSettled: () => setPendingAction(null) },
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6" data-testid="manager-view">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Manager approvals</h1>
        <p className="text-sm text-slate-500">Review pending time-off requests.</p>
      </header>

      {pendingQuery.isLoading ? (
        <Skeleton className="h-48 w-full" data-testid="manager-pending-loading" />
      ) : pendingQuery.isError ? (
        <p className="text-sm text-red-600" data-testid="manager-pending-error">
          Unable to load pending requests.
        </p>
      ) : !sortedRequests.length ? (
        <p className="text-sm text-slate-500" data-testid="manager-pending-empty">
          No pending requests.
        </p>
      ) : (
        <>
          <div className="space-y-4 md:hidden" data-testid="manager-pending-cards">
            {sortedRequests.map((request) => {
              const isExpanded = expandedId === request.id;
              return (
                <div
                  key={request.id}
                  className="rounded-lg border border-slate-200 bg-white"
                  data-testid={`manager-request-card-${request.id}`}
                >
                  <div className="flex items-start gap-2 p-4">
                    <ExpandToggle
                      requestId={request.id}
                      isExpanded={isExpanded}
                      onToggle={() => setExpandedId(isExpanded ? null : request.id)}
                    />
                    <div className="min-w-0 flex-1 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900">{request.employeeName}</p>
                          <p className="text-sm text-slate-500">{request.locationName}</p>
                        </div>
                        <RequestStatusBadge status={request.status} />
                      </div>
                      <p className="text-sm text-slate-600">
                        {request.startDate} – {request.endDate} · {request.days} days
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <RequestRowActions
                          request={request}
                          onApprove={() => setPendingAction({ request, status: 'approved' })}
                          onDeny={() => setPendingAction({ request, status: 'denied' })}
                        />
                      </div>
                    </div>
                  </div>
                  {isExpanded ? (
                    <div className="border-t border-slate-100 px-4 py-3">
                      <ExpandedBalanceContent request={request} />
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="hidden md:block">
            <Table data-testid="manager-pending-table">
            <TableHeader>
              <TableRow>
                <TableHead className="w-10" />
                <TableHead>Employee</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Dates</TableHead>
                <TableHead>Days</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedRequests.map((request) => {
                const isExpanded = expandedId === request.id;
                return (
                  <Fragment key={request.id}>
                    <TableRow data-testid={`manager-request-row-${request.id}`}>
                      <TableCell>
                        <ExpandToggle
                          requestId={request.id}
                          isExpanded={isExpanded}
                          onToggle={() => setExpandedId(isExpanded ? null : request.id)}
                        />
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{request.employeeName}</TableCell>
                      <TableCell className="whitespace-nowrap">{request.locationName}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        {request.startDate} – {request.endDate}
                      </TableCell>
                      <TableCell>{request.days}</TableCell>
                      <TableCell>
                        <RequestStatusBadge status={request.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <RequestRowActions
                            request={request}
                            onApprove={() => setPendingAction({ request, status: 'approved' })}
                            onDeny={() => setPendingAction({ request, status: 'denied' })}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                    {isExpanded ? <ExpandedBalanceRow request={request} /> : null}
                  </Fragment>
                );
              })}
            </TableBody>
            </Table>
          </div>
        </>
      )}

      <Dialog open={Boolean(pendingAction)} onOpenChange={(open) => !open && setPendingAction(null)}>
        <DialogContent data-testid="manager-confirm-dialog">
          <DialogHeader>
            <DialogTitle>
              {pendingAction?.status === 'approved' ? 'Approve request' : 'Deny request'}
            </DialogTitle>
            <DialogDescription>
              {pendingAction
                ? `${pendingAction.request.employeeName} · ${pendingAction.request.locationName} · ${pendingAction.request.days} days`
                : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingAction(null)} data-testid="manager-confirm-cancel">
              Cancel
            </Button>
            <Button
              variant={pendingAction?.status === 'denied' ? 'destructive' : 'default'}
              disabled={isSaving}
              onClick={confirmAction}
              data-testid="manager-confirm-submit"
            >
              {isSaving ? 'Saving…' : 'Confirm'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
