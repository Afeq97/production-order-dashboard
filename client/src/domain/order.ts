// Mirrors server/src/orders/order.types.ts and the transition rules in order.service.ts.

export const ORDER_STATUSES = ['Pending', 'In Progress', 'Completed'] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface Order {
  id: number;
  productName: string;
  quantity: number;
  status: OrderStatus;
  /** Calendar date, `YYYY-MM-DD`. */
  dueDate: string;
  createdAt: string;
  updatedAt: string;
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
