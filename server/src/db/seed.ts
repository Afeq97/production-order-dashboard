import { addDays, toIsoDate } from '../lib/dates.js';
import { OrderRepository } from '../orders/order.repository.js';
import type { OrderStatus } from '../orders/order.types.js';
import type { Db } from './connection.js';

interface SampleOrder {
  productName: string;
  quantity: number;
  status: OrderStatus;
  /** Due date relative to today, so the sample data never goes stale. */
  dueInDays: number;
}

/**
 * A realistic mix whenever the seed runs: finished work in the past, two open
 * orders already overdue (one started, one not), one due today, and the rest
 * spread over the next month.
 */
const SAMPLE_ORDERS: readonly SampleOrder[] = [
  { productName: 'Aluminium Housing A-200', quantity: 500, status: 'Completed', dueInDays: -12 },
  { productName: 'Steel Bracket SB-14', quantity: 1200, status: 'Completed', dueInDays: -5 },
  { productName: 'Drive Shaft DS-7', quantity: 150, status: 'Pending', dueInDays: -3 },
  { productName: 'Hydraulic Valve HV-3', quantity: 80, status: 'In Progress', dueInDays: -2 },
  { productName: 'Gearbox Assembly G-90', quantity: 40, status: 'In Progress', dueInDays: 0 },
  { productName: 'PCB Controller Board v2', quantity: 300, status: 'In Progress', dueInDays: 3 },
  { productName: 'Rubber Gasket RG-50', quantity: 5000, status: 'Pending', dueInDays: 6 },
  { productName: 'Sensor Module SM-1', quantity: 750, status: 'Pending', dueInDays: 14 },
  { productName: 'Copper Wiring Harness', quantity: 220, status: 'Pending', dueInDays: 21 },
  { productName: 'Injection Mould IM-12', quantity: 10, status: 'Pending', dueInDays: 30 },
];

function insertSamples(db: Db, now: Date): void {
  const repository = new OrderRepository(db);
  const timestamp = now.toISOString();
  for (const { dueInDays, ...order } of SAMPLE_ORDERS) {
    repository.insert({
      ...order,
      dueDate: toIsoDate(addDays(now, dueInDays)),
      createdAt: timestamp,
      updatedAt: timestamp,
    });
  }
}

/** Replaces every order with the sample set. Destructive by design (`npm run seed`). */
export function seed(db: Db, now: Date = new Date()): number {
  db.transaction(() => {
    db.prepare('DELETE FROM orders').run();
    db.prepare("DELETE FROM sqlite_sequence WHERE name = 'orders'").run();
    insertSamples(db, now);
  })();

  return SAMPLE_ORDERS.length;
}

/**
 * Adds the sample orders only if there are no orders at all, so a fresh
 * install has something to show and existing data is never touched. Returns
 * how many orders it added (0 when the table already had any).
 *
 * The check and the inserts share one IMMEDIATE transaction, which takes the
 * write lock first: two servers starting at once can't both see an empty table.
 */
export function seedIfEmpty(db: Db, now: Date = new Date()): number {
  return db
    .transaction(() => {
      const hasOrders = db.prepare('SELECT 1 FROM orders LIMIT 1').pluck().get() !== undefined;
      if (hasOrders) return 0;
      insertSamples(db, now);
      return SAMPLE_ORDERS.length;
    })
    .immediate();
}
