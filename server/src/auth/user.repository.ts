import type { Statement } from 'better-sqlite3';
import type { Db } from '../db/connection.js';
import type { UserRecord } from './auth.types.js';

interface UserRow {
  id: number;
  username: string;
  password_hash: string;
}

const toUser = (row: UserRow): UserRecord => ({
  id: row.id,
  username: row.username,
  passwordHash: row.password_hash,
});

/** All SQL for users. Usernames are compared case-insensitively (COLLATE NOCASE). */
export class UserRepository {
  private readonly stmts: {
    findByUsername: Statement<{ username: string }, UserRow>;
    upsert: Statement<Record<string, unknown>, UserRow>;
  };

  constructor(db: Db) {
    this.stmts = {
      findByUsername: db.prepare(
        'SELECT id, username, password_hash FROM users WHERE username = @username',
      ),
      upsert: db.prepare(`
        INSERT INTO users (username, password_hash, created_at, updated_at)
        VALUES (@username, @passwordHash, @now, @now)
        ON CONFLICT (username) DO UPDATE
          SET password_hash = excluded.password_hash, updated_at = excluded.updated_at
        RETURNING id, username, password_hash
      `),
    };
  }

  findByUsername(username: string): UserRecord | undefined {
    const row = this.stmts.findByUsername.get({ username });
    return row ? toUser(row) : undefined;
  }

  /** Creates the user, or sets a new password hash if the username exists. */
  upsert(username: string, passwordHash: string, now: Date): UserRecord {
    const row = this.stmts.upsert.get({ username, passwordHash, now: now.toISOString() });
    if (!row) throw new Error(`Failed to save user ${username}`);
    return toUser(row);
  }
}
