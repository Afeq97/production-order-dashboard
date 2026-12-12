import type { RequestHandler } from 'express';
import { UnauthorizedError } from '../errors.js';
import type { TokenService } from './token.service.js';

const BEARER = /^Bearer\s+(\S+)$/i;

/**
 * Lets a request through only with a valid `Authorization: Bearer <jwt>` header,
 * and puts the caller in `res.locals.user`. Otherwise responds 401.
 */
export function requireAuth(tokens: TokenService): RequestHandler {
  return (req, res, next) => {
    const token = BEARER.exec(req.headers.authorization ?? '')?.[1];
    if (!token) throw new UnauthorizedError('Authentication required');

    const user = tokens.verify(token);
    if (!user) throw new UnauthorizedError('Invalid or expired token');

    res.locals.user = user;
    next();
  };
}
