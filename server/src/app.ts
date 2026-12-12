import express, { type Express } from 'express';
import helmet from 'helmet';
import { createAuthRouter } from './auth/auth.routes.js';
import { AuthService } from './auth/auth.service.js';
import { requireAuth } from './auth/requireAuth.js';
import { TokenService } from './auth/token.service.js';
import { UserRepository } from './auth/user.repository.js';
import type { Db } from './db/connection.js';
import { toIsoDate } from './lib/dates.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFoundHandler } from './middleware/notFound.js';
import { requestLogger, type LogFn } from './middleware/requestLogger.js';
import { OrderRepository } from './orders/order.repository.js';
import { createOrdersRouter } from './orders/order.routes.js';
import { OrderService } from './orders/order.service.js';

export interface AppDependencies {
  db: Db;
  /** JWT signing secret and token lifetime. */
  auth: { jwtSecret: string; tokenTtlSeconds: number };
  /** Clock, injectable so tests can fix "today". */
  now?: () => Date;
  /** Where request log lines go, or `false` for none (tests). Defaults to console.log. */
  logRequest?: LogFn | false;
}

/** Builds the Express app without listening, so tests can drive it directly. */
export function createApp({
  db,
  auth,
  now = () => new Date(),
  logRequest = console.log,
}: AppDependencies): Express {
  const app = express();

  // First, so every request is logged, including ones later middleware rejects.
  if (logRequest) app.use(requestLogger(logRequest));
  // Security headers on every response, errors included (nosniff, frame and
  // referrer policies, CSP, no X-Powered-By). Express 5 sets none of these itself.
  app.use(helmet());
  app.use(express.json({ limit: '10kb' }));

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  const tokens = new TokenService({
    secret: auth.jwtSecret,
    ttlSeconds: auth.tokenTtlSeconds,
    now,
  });
  app.use('/api/auth', createAuthRouter(new AuthService(new UserRepository(db), tokens)));

  // Everything under /api/orders needs a valid token.
  const orderService = new OrderService(new OrderRepository(db), now);
  app.use(
    '/api/orders',
    requireAuth(tokens),
    createOrdersRouter(orderService, () => toIsoDate(now())),
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
