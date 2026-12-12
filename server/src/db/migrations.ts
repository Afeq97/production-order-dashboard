import type { Database } from 'better-sqlite3';

/**
 * Ordered, append-only list of schema migrations. Each runs once; the applied
 * count is tracked in SQLite's `user_version` pragma. Never edit a migration
 * that has shipped: add a new one.
 */
const MIGRATIONS: readonly string[] = [
  `
  CREATE TABLE orders (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    product_name TEXT    NOT NULL CHECK (length(product_name) BETWEEN 1 AND 100),
    quantity     INTEGER NOT NULL CHECK (quantity > 0),
    status       TEXT    NOT NULL DEFAULT 'Pending'
                         CHECK (status IN ('Pending', 'In Progress', 'Completed')),
    due_date     TEXT    NOT NULL,
    created_at   TEXT    NOT NULL,
    updated_at   TEXT    NOT NULL
  );

  -- Default listing: ORDER BY due_date.
  CREATE INDEX idx_orders_due_date ON orders (due_date, id);

  -- Filtered listing: WHERE status = ? ORDER BY due_date. The composite index
  -- also serves plain lookups by status.
  CREATE INDEX idx_orders_status_due_date ON orders (status, due_date, id);
  `,
  `
  -- UNIQUE also indexes username, which is how logins look users up.
  CREATE TABLE users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT    NOT NULL UNIQUE COLLATE NOCASE
                          CHECK (length(username) BETWEEN 1 AND 100),
    password_hash TEXT    NOT NULL,
    created_at    TEXT    NOT NULL,
    updated_at    TEXT    NOT NULL
  );
  `,
];

export function migrate(db: Database): void {
  const current = db.pragma('user_version', { simple: true }) as number;

  for (let version = current; version < MIGRATIONS.length; version++) {
    db.transaction(() => {
      db.exec(MIGRATIONS[version]!);
      db.pragma(`user_version = ${version + 1}`);
    })();
  }
}
