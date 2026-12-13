import { describe, expect, it } from 'vitest';
import { openDatabase } from '../src/db/connection.js';
import { migrate } from '../src/db/migrations.js';
import { seed, seedIfEmpty } from '../src/db/seed.js';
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

  it('seeds an empty database on start, but never adds to or changes existing orders', () => {
    const db = openDatabase(':memory:');
    const orders = () => db.prepare('SELECT id, product_name FROM orders ORDER BY id').all();

    expect(seedIfEmpty(db, NOW)).toBe(10);
    expect(orders()).toHaveLength(10);

    // A restart: orders exist, so nothing is added.
    expect(seedIfEmpty(db, NOW)).toBe(0);
    expect(orders()).toHaveLength(10);

    // Real data, even a single order, is left exactly as it is.
    db.prepare('DELETE FROM orders').run();
    db.prepare(
      `INSERT INTO orders (product_name, quantity, status, due_date, created_at, updated_at)
       VALUES ('My real order', 1, 'Pending', '2026-07-01', ?, ?)`,
    ).run(NOW.toISOString(), NOW.toISOString());
    const before = orders();
    expect(seedIfEmpty(db, NOW)).toBe(0);
    expect(orders()).toEqual(before);
  });

  it('dates the sample orders relative to the day it runs, with overdue, due-today and upcoming orders', () => {
    // Any day works: the mix is the same whenever the seed runs.
    for (const now of [NOW, new Date('2031-02-27T23:59:00.000Z')]) {
      const db = openDatabase(':memory:');
      seed(db, now);
      const today = now.toISOString().slice(0, 10);
      const open = (where: string) =>
        db
          .prepare(`SELECT COUNT(*) FROM orders WHERE status != 'Completed' AND ${where}`)
          .pluck()
          .get(today);

      expect(open('due_date < ?')).toBe(2); // overdue
      expect(open('due_date = ?')).toBe(1); // due today
      expect(open('due_date > ?')).toBe(5); // upcoming
      expect(
        db.prepare("SELECT COUNT(*) FROM orders WHERE status = 'Completed'").pluck().get(),
      ).toBe(2);
    }
  });
});
