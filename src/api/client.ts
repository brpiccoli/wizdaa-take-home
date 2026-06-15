import type { HCMError } from '@/types';

export class ApiError extends Error {
  readonly code: string;
  readonly statusCode: number;

  constructor(error: HCMError, statusCode: number) {
    super(error.message);
    this.name = 'ApiError';
    this.code = error.code;
    this.statusCode = statusCode;
  }
}

const parseHcmError = async (response: Response): Promise<HCMError> => {
  try {
    const body = (await response.json()) as Partial<HCMError>;
    if (body.code && body.message) {
      return {
        code: body.code,
        message: body.message,
        statusCode: response.status,
      };
    }
  } catch {
    // fall through to generic error
  }

  return {
    code: 'UNKNOWN_ERROR',
    message: response.statusText || 'An unexpected error occurred.',
    statusCode: response.status,
  };
};

export async function apiFetch<T>(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(input, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const error = await parseHcmError(response);
    throw new ApiError(error, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
