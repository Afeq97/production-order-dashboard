import type { Db } from '../db/connection.js';
import { hashPassword, verifyPassword } from './password.js';
import { UserRepository } from './user.repository.js';

export interface DemoCredentials {
  username: string;
  password: string;
}

/**
 * Makes sure the demo user from `.env` exists with that password. Safe to run
 * on every start: it changes nothing when the stored hash already matches.
 */
export async function ensureDemoUser(
  db: Db,
  { username, password }: DemoCredentials,
  now: Date = new Date(),
  rounds?: number,
): Promise<'created' | 'updated' | 'unchanged'> {
  const users = new UserRepository(db);
  const existing = users.findByUsername(username);
  if (existing && (await verifyPassword(password, existing.passwordHash))) return 'unchanged';

  users.upsert(username, await hashPassword(password, rounds), now);
  return existing ? 'updated' : 'created';
}
