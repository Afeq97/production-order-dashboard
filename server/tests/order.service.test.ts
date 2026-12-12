import { describe, expect, it } from 'vitest';
import { canTransition } from '../src/orders/order.service.js';
import { ORDER_STATUSES, type OrderStatus } from '../src/orders/order.types.js';

const ALLOWED: ReadonlyArray<[OrderStatus, OrderStatus]> = [
  ['Pending', 'In Progress'],
  ['In Progress', 'Completed'],
  ['In Progress', 'Pending'],
];

const isAllowed = (from: OrderStatus, to: OrderStatus) =>
  ALLOWED.some(([f, t]) => f === from && t === to);

describe('canTransition', () => {
  const pairs = ORDER_STATUSES.flatMap((from) => ORDER_STATUSES.map((to) => [from, to] as const));

  it.each(pairs)('%s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(isAllowed(from, to));
  });

  it('treats Completed as final', () => {
    for (const to of ORDER_STATUSES) expect(canTransition('Completed', to)).toBe(false);
  });
});
