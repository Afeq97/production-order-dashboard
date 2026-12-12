import bcrypt from 'bcryptjs';
import type { Express } from 'express';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { TokenService } from '../src/auth/token.service.js';
import { UserRepository } from '../src/auth/user.repository.js';
import { openDatabase, type Db } from '../src/db/connection.js';
import type { Order, OrderWithPriority } from '../src/orders/order.types.js';

/** A fixed "now" so date rules are deterministic. Today is 2026-06-15 (UTC). */
export const NOW = new Date('2026-06-15T12:00:00.000Z');
export const TODAY = '2026-06-15';

/**
 * Test-only signing settings. Tokens last 30 days because some tests move the
 * clock forward a few days and still need to be logged in.
 */
export const TEST_AUTH = {
  jwtSecret: 'test-secret-that-is-at-least-32-characters',
  tokenTtlSeconds: 30 * 24 * 60 * 60,
};

/** The user every test app starts with. */
export const TEST_USER = { username: 'tester', password: 'correct-horse-battery' };

export interface TestContext {
  app: Express;
  db: Db;
  /** The app's clock. Assign to `clock.now` to move time forward. */
  clock: { now: Date };
  /** A valid token for TEST_USER, issued at NOW. */
  token: string;
  /** Supertest agent that sends `Authorization: Bearer <token>` on every request. */
  api: request.Agent;
}

/** A fresh app on its own in-memory database, with TEST_USER in it. */
export function buildTestApp(): TestContext {
  const db = openDatabase(':memory:');
  const clock = { now: NOW };
  const now = () => clock.now;
  const app = createApp({ db, auth: TEST_AUTH, now, logRequest: false });

  // Cost 4 (the minimum) keeps tests fast; production uses BCRYPT_ROUNDS.
  const user = new UserRepository(db).upsert(
    TEST_USER.username,
    bcrypt.hashSync(TEST_USER.password, 4),
    NOW,
  );
  const tokens = new TokenService({
    secret: TEST_AUTH.jwtSecret,
    ttlSeconds: TEST_AUTH.tokenTtlSeconds,
    now,
  });
  const token = tokens.sign({ id: user.id, username: user.username });

  return { app, db, clock, token, api: request.agent(app).auth(token, { type: 'bearer' }) };
}

export async function createOrder(
  api: request.Agent,
  overrides: Partial<Order> = {},
): Promise<OrderWithPriority> {
  const res = await api
    .post('/api/orders')
    .send({ productName: 'Widget', quantity: 10, dueDate: '2026-07-01', ...overrides });
  if (res.status !== 201) throw new Error(`createOrder failed: ${JSON.stringify(res.body)}`);
  return res.body as OrderWithPriority;
}
