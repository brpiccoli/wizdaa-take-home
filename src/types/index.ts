export type RequestStatus = 'pending' | 'approved' | 'denied';

export interface Balance {
  employeeId: string;
  locationId: string;
  locationName: string;
  availableDays: number;
  version: number;
  updatedAt: string;
}

export interface TimeOffRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  locationId: string;
  locationName: string;
  startDate: string;
  endDate: string;
  days: number;
  status: RequestStatus;
  createdAt: string;
  updatedAt: string;
}

export interface HCMError {
  code: string;
  message: string;
  statusCode?: number;
}

export interface RequestFilters {
  status?: RequestStatus;
  employeeId?: string;
}

export interface SubmitRequestInput {
  employeeId: string;
  locationId: string;
  startDate: string;
  endDate: string;
  days: number;
}

export interface UpdateRequestStatusInput {
  status: Exclude<RequestStatus, 'pending'>;
}
