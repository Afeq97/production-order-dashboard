import type { ErrorRequestHandler, Response } from 'express';
import { AppError } from '../errors.js';

interface ErrorBody {
  error: { code: string; message: string; details?: unknown };
}

/** Errors raised by express.json() carry an HTTP status and a `type`. */
interface HttpError extends Error {
  status: number;
  type?: string;
  expose?: boolean;
}

function isClientHttpError(err: unknown): err is HttpError {
  if (!(err instanceof Error)) return false;
  const status = (err as Partial<HttpError>).status;
  return typeof status === 'number' && status >= 400 && status < 500;
}

function send(res: Response, status: number, body: ErrorBody): void {
  res.status(status).json(body);
}

/** Turns any thrown error into the API's `{ error: { code, message, details? } }` shape. */
export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof AppError) {
    const body: ErrorBody = { error: { code: err.code, message: err.message } };
    if (err.details !== undefined) body.error.details = err.details;
    // RFC 9110: a 401 names the scheme the client should authenticate with.
    if (err.status === 401) res.setHeader('WWW-Authenticate', 'Bearer');
    send(res, err.status, body);
    return;
  }

  if (isClientHttpError(err)) {
    const message =
      err.type === 'entity.parse.failed' ? 'Request body is not valid JSON' : err.message;
    send(res, err.status, { error: { code: 'BAD_REQUEST', message } });
    return;
  }

  // Unexpected: log the detail, return nothing internal to the client.
  console.error(err);
  send(res, 500, { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' } });
};
