import { describe, expect, it } from 'vitest';
import { ensureDemoUser } from '../src/auth/demoUser.js';
import { verifyPassword } from '../src/auth/password.js';
import { UserRepository } from '../src/auth/user.repository.js';
import { openDatabase } from '../src/db/connection.js';
import { NOW } from './helpers.js';

const ROUNDS = 4; // fastest bcrypt cost, for tests only

describe('ensureDemoUser', () => {
  it('creates the user once, stores only a bcrypt hash, and follows a password change', async () => {
    const db = openDatabase(':memory:');
    const users = new UserRepository(db);
    const demo = { username: 'demo', password: 'demo-password' };

    expect(await ensureDemoUser(db, demo, NOW, ROUNDS)).toBe('created');
    const stored = users.findByUsername('demo');
    expect(stored?.passwordHash).toMatch(/^\$2[aby]\$04\$/);
    expect(stored?.passwordHash).not.toContain('demo-password');

    expect(await ensureDemoUser(db, demo, NOW, ROUNDS)).toBe('unchanged');

    expect(await ensureDemoUser(db, { ...demo, password: 'new-password' }, NOW, ROUNDS)).toBe(
      'updated',
    );
    const updated = users.findByUsername('demo');
    expect(updated?.id).toBe(stored?.id);
    expect(await verifyPassword('new-password', updated!.passwordHash)).toBe(true);
    expect(db.prepare('SELECT COUNT(*) FROM users').pluck().get()).toBe(1);
  });
});
