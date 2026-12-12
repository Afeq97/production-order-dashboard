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

export const PRIORITY_LABELS = ['High', 'Medium', 'Low'] as const;

export type PriorityLabel = (typeof PRIORITY_LABELS)[number];

/** An order as the API returns it: the stored order plus its priority, computed for today. */
export interface OrderWithPriority extends Order {
  /** 0–100, from priority.ts. Not stored: it changes as the due date approaches. */
  priorityScore: number;
  priorityLabel: PriorityLabel;
}

export const ORDER_SORTS = ['dueDate', 'priority'] as const;

export type OrderSort = (typeof ORDER_SORTS)[number];

export interface NewOrder {
  productName: string;
  quantity: number;
  dueDate: string;
}

export interface OrderListQuery {
  status?: OrderStatus;
  sort: OrderSort;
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
