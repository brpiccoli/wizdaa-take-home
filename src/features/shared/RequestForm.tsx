import type { FormEvent } from 'react';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button.tsx';
import { Input } from '@/components/ui/input.tsx';
import { Label } from '@/components/ui/label.tsx';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select.tsx';
import type { Balance } from '@/types';

export interface RequestFormValues {
  locationId: string;
  startDate: string;
  endDate: string;
  days: number;
}

export interface RequestFormProps {
  employeeId: string;
  locations: Balance[];
  isSubmitting: boolean;
  errorMessage?: string | null;
  onSubmit: (values: RequestFormValues) => void;
}

const countWeekdays = (startDate: string, endDate: string): number => {
  if (!startDate || !endDate) {
    return 0;
  }

  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return 0;
  }

  let days = 0;
  const cursor = new Date(start);
  while (cursor <= end) {
    const day = cursor.getDay();
    if (day !== 0 && day !== 6) {
      days += 1;
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  return days;
};

export function RequestForm({
  employeeId,
  locations,
  isSubmitting,
  errorMessage,
  onSubmit,
}: RequestFormProps) {
  const [locationId, setLocationId] = useState(locations[0]?.locationId ?? '');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [daysOverride, setDaysOverride] = useState('');

  useEffect(() => {
    if (locationId) {
      return;
    }

    const firstLocationId = locations[0]?.locationId;
    if (firstLocationId) {
      setLocationId(firstLocationId);
    }
  }, [locationId, locations]);

  const computedDays = useMemo(() => countWeekdays(startDate, endDate), [startDate, endDate]);
  const days = daysOverride ? Number(daysOverride) : computedDays;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!locationId || !startDate || !endDate || !days || days <= 0) {
      return;
    }

    onSubmit({
      locationId,
      startDate,
      endDate,
      days,
    });
  };

  return (
    <form
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      onSubmit={handleSubmit}
      data-testid="request-form"
    >
      <div>
        <h2 className="text-lg font-semibold">Request time off</h2>
        <p className="text-sm text-slate-500">Employee: {employeeId}</p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="location">Location</Label>
        <Select value={locationId} onValueChange={setLocationId}>
          <SelectTrigger id="location" data-testid="request-form-location">
            <SelectValue placeholder="Select a location" />
          </SelectTrigger>
          <SelectContent>
            {locations.map((location) => (
              <SelectItem key={location.locationId} value={location.locationId}>
                {location.locationName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="start-date">Start date</Label>
          <Input
            id="start-date"
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            data-testid="request-form-start-date"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="end-date">End date</Label>
          <Input
            id="end-date"
            type="date"
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
            data-testid="request-form-end-date"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="days">Days</Label>
        <Input
          id="days"
          type="number"
          min={1}
          value={daysOverride || (computedDays > 0 ? String(computedDays) : '')}
          onChange={(event) => setDaysOverride(event.target.value)}
          data-testid="request-form-days"
        />
        <p className="text-xs text-slate-500">Weekdays between start and end dates (editable).</p>
      </div>

      {errorMessage ? (
        <p className="text-sm text-red-600" data-testid="request-form-error" role="alert">
          {errorMessage}
        </p>
      ) : null}

      <Button type="submit" disabled={isSubmitting || !locationId} data-testid="request-form-submit">
        {isSubmitting ? 'Submitting…' : 'Submit request'}
      </Button>
    </form>
  );
}
