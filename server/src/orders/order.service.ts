import { InvalidStatusTransitionError, NotFoundError } from '../errors.js';
import { toIsoDate } from '../lib/dates.js';
import { calculatePriority } from './priority.js';
import type { OrderRepository } from './order.repository.js';
import type {
  NewOrder,
  Order,
  OrderListQuery,
  OrderStatus,
  OrderWithPriority,
  Page,
} from './order.types.js';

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

  list({ status, sort, page, pageSize }: OrderListQuery): Page<OrderWithPriority> {
    const offset = (page - 1) * pageSize;
    let data: OrderWithPriority[];
    let total: number;

    if (sort === 'priority') {
      // The score depends on today, so it can't be sorted in SQL: score every
      // matching order, sort, then take the page (see README, Scalability).
      const ranked = this.repository
        .listAllMatching(status)
        .map((order) => this.withPriority(order))
        .sort(byPriority);
      total = ranked.length;
      data = ranked.slice(offset, offset + pageSize);
    } else {
      const result = this.repository.list({ status, limit: pageSize, offset });
      total = result.total;
      data = result.orders.map((order) => this.withPriority(order));
    }

    return {
      data,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    };
  }

  /** New orders always start as Pending. */
  create(input: NewOrder): OrderWithPriority {
    const timestamp = this.now().toISOString();
    const order = this.repository.insert({
      ...input,
      status: 'Pending',
      createdAt: timestamp,
      updatedAt: timestamp,
    });
    return this.withPriority(order);
  }

  updateStatus(id: number, status: OrderStatus): OrderWithPriority {
    const order = this.repository.findById(id);
    if (!order) throw new NotFoundError(`Order ${id} not found`);

    // Idempotent: asking for the status it already has is a no-op, not an error,
    // so retried or duplicate requests succeed. Nothing is written; updatedAt stays.
    if (order.status === status) return this.withPriority(order);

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
    return this.withPriority(updated);
  }

  /** Adds today's priority to a stored order. */
  private withPriority(order: Order): OrderWithPriority {
    const { score, label } = calculatePriority(order, toIsoDate(this.now()));
    return { ...order, priorityScore: score, priorityLabel: label };
  }
}

/** Highest score first; ties go to the earlier due date, then the lower id. */
function byPriority(a: OrderWithPriority, b: OrderWithPriority): number {
  return b.priorityScore - a.priorityScore || a.dueDate.localeCompare(b.dueDate) || a.id - b.id;
}
