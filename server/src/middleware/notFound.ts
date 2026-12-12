import type { RequestHandler } from 'express';
import { NotFoundError } from '../errors.js';

/** Catches requests that matched no route. Mount after all routes. */
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new NotFoundError(`Route ${req.method} ${req.path} not found`));
};
