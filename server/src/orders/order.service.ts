import { InvalidStatusTransitionError, NotFoundError } from '../errors.js';
import type { OrderRepository } from './order.repository.js';
import type { NewOrder, Order, OrderListQuery, OrderStatus, Page } from './order.types.js';

/** The status workflow. Completed is final. */
export const ALLOWED_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  Pending: ['In Progress'],
  'In Progress': ['Completed', 'Pending'],
  Completed: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export class OrderService {
  constructor(
    private readonly repository: OrderRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  list({ status, page, pageSize }: OrderListQuery): Page<Order> {
    const { orders, total } = this.repository.list({
      status,
      limit: pageSize,
      offset: (page - 1) * pageSize,
    });
    return {
      data: orders,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    };
  }

  /** New orders always start as Pending. */
  create(input: NewOrder): Order {
    const timestamp = this.now().toISOString();
    return this.repository.insert({
      ...input,
      status: 'Pending',
      createdAt: timestamp,
      updatedAt: timestamp,
    });
  }

  updateStatus(id: number, status: OrderStatus): Order {
    const order = this.repository.findById(id);
    if (!order) throw new NotFoundError(`Order ${id} not found`);

    // Idempotent: asking for the status it already has is a no-op, not an error,
    // so retried or duplicate requests succeed. Nothing is written; updatedAt stays.
    if (order.status === status) return order;

    if (!canTransition(order.status, status)) {
      const allowed = ALLOWED_TRANSITIONS[order.status];
      throw new InvalidStatusTransitionError(
        `Cannot change status from "${order.status}" to "${status}"`,
        { from: order.status, to: status, allowed },
      );
    }

    const updated = this.repository.updateStatus(
      id,
      order.status,
      status,
      this.now().toISOString(),
    );
    if (!updated) {
      // Another request changed the order between our read and write.
      throw new InvalidStatusTransitionError(
        `Order ${id} was changed by another request; reload and try again`,
      );
    }
    return updated;
  }
}
