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

/** Replaces every order with the sample set. Destructive by design. */
export function seed(db: Db, now: Date = new Date()): number {
  const repository = new OrderRepository(db);
  const timestamp = now.toISOString();

  db.transaction(() => {
    db.prepare('DELETE FROM orders').run();
    db.prepare("DELETE FROM sqlite_sequence WHERE name = 'orders'").run();
    for (const { dueInDays, ...order } of SAMPLE_ORDERS) {
      repository.insert({
        ...order,
        dueDate: toIsoDate(addDays(now, dueInDays)),
        createdAt: timestamp,
        updatedAt: timestamp,
      });
    }
  })();

  return SAMPLE_ORDERS.length;
}
