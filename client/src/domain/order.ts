// Mirrors server/src/orders/order.types.ts and the transition rules in order.service.ts.

export const ORDER_STATUSES = ['Pending', 'In Progress', 'Completed'] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type PriorityLabel = 'High' | 'Medium' | 'Low';

/** How the list is ordered: by due date (default) or by AI priority score. */
export const ORDER_SORTS = ['dueDate', 'priority'] as const;

export type OrderSort = (typeof ORDER_SORTS)[number];

export interface Order {
  id: number;
  productName: string;
  quantity: number;
  status: OrderStatus;
  /** Calendar date, `YYYY-MM-DD`. */
  dueDate: string;
  createdAt: string;
  updatedAt: string;
  /** 0–100, computed by the server for today (server/src/orders/priority.ts). */
  priorityScore: number;
  priorityLabel: PriorityLabel;
}

export interface NewOrder {
  productName: string;
  quantity: number;
  dueDate: string;
}

export interface Pagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface OrderPage {
  data: Order[];
  pagination: Pagination;
}

/** The forward step for each status, and the verb shown on its button. Completed is final. */
export const NEXT_STEP: Readonly<
  Record<OrderStatus, { status: OrderStatus; action: string } | null>
> = {
  Pending: { status: 'In Progress', action: 'Start' },
  'In Progress': { status: 'Completed', action: 'Complete' },
  Completed: null,
};

/**
 * Not completed, and due before `today` (a UTC `YYYY-MM-DD`). Due today is not
 * overdue: the same rule as the server's due-date check and the summary count.
 */
export function isOverdue(order: Pick<Order, 'status' | 'dueDate'>, today: string): boolean {
  return order.status !== 'Completed' && order.dueDate < today;
}
