export type ErrorCode =
  'VALIDATION_ERROR' | 'NOT_FOUND' | 'INVALID_STATUS_TRANSITION' | 'INTERNAL_ERROR';

/** An error that is safe to show to API clients, with its HTTP status. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(400, 'VALIDATION_ERROR', message, details);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(404, 'NOT_FOUND', message);
  }
}

export class InvalidStatusTransitionError extends AppError {
  constructor(message: string, details?: unknown) {
    super(409, 'INVALID_STATUS_TRANSITION', message, details);
  }
}
