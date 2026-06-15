import { Badge } from '@/components/ui/badge.tsx';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card.tsx';
import { cn } from '@/lib/utils.ts';

export interface BalanceCardProps {
  locationName: string;
  availableDays: number;
  isStale?: boolean;
  isOptimistic?: boolean;
}

export function BalanceCard({
  locationName,
  availableDays,
  isStale = false,
  isOptimistic = false,
}: BalanceCardProps) {
  return (
    <Card
      data-testid={`balance-card-${locationName.replace(/\s+/g, '-').toLowerCase()}`}
      className={cn(isOptimistic && 'ring-2 ring-sky-300')}
    >
      <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
        <CardTitle className="text-base font-medium">{locationName}</CardTitle>
        {isStale ? (
          <Badge variant="warning" data-testid="balance-stale-badge">
            Stale
          </Badge>
        ) : null}
      </CardHeader>
      <CardContent>
        <p className="text-3xl font-bold" data-testid="balance-available-days">
          {availableDays}
        </p>
        <p className="text-sm text-slate-500">days available</p>
        {isOptimistic ? (
          <p className="mt-2 text-xs text-sky-700" data-testid="balance-optimistic-overlay">
            Updating balance…
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
