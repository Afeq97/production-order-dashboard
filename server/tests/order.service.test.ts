import { describe, expect, it, vi } from 'vitest';
import { openDatabase } from '../src/db/connection.js';
import { InvalidStatusTransitionError } from '../src/errors.js';
import { OrderRepository } from '../src/orders/order.repository.js';
import { canTransition, OrderService } from '../src/orders/order.service.js';
import { ORDER_STATUSES, type OrderStatus } from '../src/orders/order.types.js';
import { NOW, TODAY } from './helpers.js';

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

describe('OrderService.updateStatus', () => {
  it('rejects a change when another request updated the order first', () => {
    const repository = new OrderRepository(openDatabase(':memory:'));
    const service = new OrderService(repository, () => NOW);
    const order = service.create({ productName: 'Widget', quantity: 1, dueDate: TODAY });
    service.updateStatus(order.id, 'In Progress');
    // This request read the order before the change above landed.
    vi.spyOn(repository, 'findById').mockReturnValue(order);

    expect(() => service.updateStatus(order.id, 'In Progress')).toThrow(
      InvalidStatusTransitionError,
    );
    vi.mocked(repository.findById).mockRestore();
    expect(repository.findById(order.id)?.status).toBe('In Progress');
  });
});
