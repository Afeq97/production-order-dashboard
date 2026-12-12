import express, { type Express } from 'express';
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
  /** Clock, injectable so tests can fix "today". */
  now?: () => Date;
  /** Where request log lines go, or `false` for none (tests). Defaults to console.log. */
  logRequest?: LogFn | false;
}

/** Builds the Express app without listening, so tests can drive it directly. */
export function createApp({
  db,
  now = () => new Date(),
  logRequest = console.log,
}: AppDependencies): Express {
  const app = express();

  app.disable('x-powered-by');
  // First, so every request is logged, including ones later middleware rejects.
  if (logRequest) app.use(requestLogger(logRequest));
  app.use(express.json({ limit: '10kb' }));

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  const orderService = new OrderService(new OrderRepository(db), now);
  app.use(
    '/api/orders',
    createOrdersRouter(orderService, () => toIsoDate(now())),
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
