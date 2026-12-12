import type { NewOrder, Order, OrderPage, OrderSort, OrderStatus } from '../domain/order';
import { request } from './http';

export { ApiError, type FieldIssue } from './http';

const ORDERS_URL = '/api/orders';

export interface ListOrdersQuery {
  page?: number;
  pageSize?: number;
  status?: OrderStatus;
  sort?: OrderSort;
}

export const ordersApi = {
  list(query: ListOrdersQuery, token: string | null): Promise<OrderPage> {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) params.set(key, String(value));
    }
    const search = params.size > 0 ? `?${params}` : '';
    return request<OrderPage>(`${ORDERS_URL}${search}`, {}, token);
  },

  create(input: NewOrder, token: string | null): Promise<Order> {
    return request<Order>(ORDERS_URL, { method: 'POST', body: JSON.stringify(input) }, token);
  },

  updateStatus(id: number, status: OrderStatus, token: string | null): Promise<Order> {
    return request<Order>(
      `${ORDERS_URL}/${id}`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      token,
    );
  },
};
