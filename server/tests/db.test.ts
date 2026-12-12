import { describe, expect, it } from 'vitest';
import { openDatabase } from '../src/db/connection.js';
import { migrate } from '../src/db/migrations.js';
import { seed } from '../src/db/seed.js';
import { NOW } from './helpers.js';

describe('database', () => {
  it('creates the orders table with indexes on status and due_date', () => {
    const db = openDatabase(':memory:');

    const indexes = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'orders'")
      .pluck()
      .all();

    expect(indexes).toEqual(
      expect.arrayContaining(['idx_orders_due_date', 'idx_orders_status_due_date']),
    );
  });

  it('uses the status index for a filtered, sorted listing', () => {
    const db = openDatabase(':memory:');

    const plan = db
      .prepare(
        "EXPLAIN QUERY PLAN SELECT * FROM orders WHERE status = 'Pending' ORDER BY due_date, id",
      )
      .all() as { detail: string }[];

    expect(plan.map((row) => row.detail).join(' ')).toContain('idx_orders_status_due_date');
  });

  it('migrates idempotently', () => {
    const db = openDatabase(':memory:');

    expect(() => migrate(db)).not.toThrow();
    expect(db.pragma('user_version', { simple: true })).toBe(2);
  });

  it('seeds 10 orders and replaces existing data when run again', () => {
    const db = openDatabase(':memory:');
    const count = () => db.prepare('SELECT COUNT(*) FROM orders').pluck().get();

    expect(seed(db, NOW)).toBe(10);
    seed(db, NOW);

    expect(count()).toBe(10);
    expect(db.prepare('SELECT MIN(id) FROM orders').pluck().get()).toBe(1);
  });
});
