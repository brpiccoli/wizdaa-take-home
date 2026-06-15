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

export interface EmployeeRecord {
  id: string;
  displayName: string;
}

export interface LocationRecord {
  id: string;
  name: string;
}

export interface BalanceRecord extends Balance {
  employeeId: string;
  locationId: string;
}

export interface TimeOffRequestRecord extends TimeOffRequest {
  id: string;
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

export interface AnniversaryInput {
  employeeId?: string;
  locationId?: string;
  bonusDays?: number;
}

export interface HcmStoreState {
  employees: EmployeeRecord[];
  locations: LocationRecord[];
  balances: Map<string, BalanceRecord>;
  requests: TimeOffRequestRecord[];
  anniversaryApplied: Set<string>;
}

export interface OperationResult<T> {
  data?: T;
  error?: {
    status: number;
    code: string;
    message: string;
  };
  silentFailure?: boolean;
}

export interface BehaviorContext {
  operation: 'read' | 'write';
}
