export const ORDER_STATUSES = ['Pending', 'In Progress', 'Completed'] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface Order {
  id: number;
  productName: string;
  quantity: number;
  status: OrderStatus;
  /** Calendar date, `YYYY-MM-DD`. */
  dueDate: string;
  /** ISO 8601 timestamp. */
  createdAt: string;
  /** ISO 8601 timestamp. */
  updatedAt: string;
}

export interface NewOrder {
  productName: string;
  quantity: number;
  dueDate: string;
}

export interface OrderListQuery {
  status?: OrderStatus;
  page: number;
  pageSize: number;
}

export interface Page<T> {
  data: T[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}
