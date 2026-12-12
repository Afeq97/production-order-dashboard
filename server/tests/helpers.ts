import type { Express } from 'express';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDatabase, type Db } from '../src/db/connection.js';
import type { Order, OrderWithPriority } from '../src/orders/order.types.js';

/** A fixed "now" so date rules are deterministic. Today is 2026-06-15 (UTC). */
export const NOW = new Date('2026-06-15T12:00:00.000Z');
export const TODAY = '2026-06-15';

export interface TestContext {
  app: Express;
  db: Db;
  /** The app's clock. Assign to `clock.now` to move time forward. */
  clock: { now: Date };
}

/** A fresh app on its own in-memory database. */
export function buildTestApp(): TestContext {
  const db = openDatabase(':memory:');
  const clock = { now: NOW };
  return { app: createApp({ db, now: () => clock.now, logRequest: false }), db, clock };
}

export async function createOrder(
  app: Express,
  overrides: Partial<Order> = {},
): Promise<OrderWithPriority> {
  const res = await request(app)
    .post('/api/orders')
    .send({ productName: 'Widget', quantity: 10, dueDate: '2026-07-01', ...overrides });
  if (res.status !== 201) throw new Error(`createOrder failed: ${JSON.stringify(res.body)}`);
  return res.body as OrderWithPriority;
}
