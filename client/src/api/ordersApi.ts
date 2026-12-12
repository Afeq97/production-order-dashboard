import type { NewOrder, Order, OrderPage, OrderSort, OrderStatus } from '../domain/order';

const ORDERS_URL = '/api/orders';

export interface FieldIssue {
  field: string;
  message: string;
}

/** A failed API call, carrying the server's `{ error: { code, message, details } }`. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Per-field problems from a 400 response, if the server sent any. */
  get fieldIssues(): FieldIssue[] {
    if (!Array.isArray(this.details)) return [];
    return this.details.filter(
      (d): d is FieldIssue =>
        typeof d === 'object' &&
        d !== null &&
        typeof d.field === 'string' &&
        typeof d.message === 'string',
    );
  }
}

interface ErrorBody {
  error?: { code?: string; message?: string; details?: unknown };
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(url, { ...init, headers });
  } catch {
    throw new ApiError(
      'Could not reach the server. Check your connection and try again.',
      0,
      'NETWORK_ERROR',
    );
  }

  const body: unknown = await response.json().catch(() => undefined);

  if (!response.ok) {
    const error = (body as ErrorBody | undefined)?.error;
    if (!error?.message) {
      throw new ApiError(
        'The server is not responding. Try again in a moment.',
        response.status,
        'UNAVAILABLE',
      );
    }
    throw new ApiError(error.message, response.status, error.code ?? 'UNKNOWN', error.details);
  }

  if (body === undefined) {
    throw new ApiError('The server sent an unexpected response.', response.status, 'BAD_RESPONSE');
  }
  return body as T;
}

export interface ListOrdersQuery {
  page?: number;
  pageSize?: number;
  status?: OrderStatus;
  sort?: OrderSort;
}

export const ordersApi = {
  list(query: ListOrdersQuery = {}): Promise<OrderPage> {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) params.set(key, String(value));
    }
    const search = params.size > 0 ? `?${params}` : '';
    return request<OrderPage>(`${ORDERS_URL}${search}`);
  },

  create(input: NewOrder): Promise<Order> {
    return request<Order>(ORDERS_URL, { method: 'POST', body: JSON.stringify(input) });
  },

  updateStatus(id: number, status: OrderStatus): Promise<Order> {
    return request<Order>(`${ORDERS_URL}/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },
};
