import { defineStore } from 'pinia';
import { computed, nextTick, ref } from 'vue';
import { ApiError, ordersApi } from '../api/ordersApi';
import {
  NEXT_STEP,
  type NewOrder,
  type Order,
  type OrderSort,
  type OrderStatus,
  type Pagination,
} from '../domain/order';

export const PAGE_SIZE = 20;

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
}

export const useOrdersStore = defineStore('orders', () => {
  const orders = ref<Order[]>([]);
  const pagination = ref<Pagination>({ page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 0 });
  /** Show only orders in this status; null means all. */
  const statusFilter = ref<OrderStatus | null>(null);
  const sortBy = ref<OrderSort>('dueDate');

  /** A list request is in flight. */
  const isLoading = ref(false);
  /** At least one list request has succeeded, so an empty list really means "no orders". */
  const hasLoaded = ref(false);
  const loadError = ref<string | null>(null);

  const isCreating = ref(false);
  /** Ids of orders whose status change is in flight. */
  const updatingIds = ref(new Set<number>());
  /** Why the last status change failed, shown above the table. */
  const actionError = ref<string | null>(null);

  /** Latest success message, read out by the app's polite live region. */
  const notice = ref('');

  const isEmpty = computed(() => hasLoaded.value && orders.value.length === 0);

  // Only the newest list request may write state, so a slow response for an
  // old page cannot overwrite a newer one.
  let latestListRequest = 0;

  async function fetchOrders(page: number = pagination.value.page): Promise<void> {
    const requestId = ++latestListRequest;
    isLoading.value = true;
    // loadError is kept until this request settles, so a failed retry leaves the
    // error (and its Try again button, which may have focus) in place.
    try {
      const result = await ordersApi.list({
        page,
        pageSize: PAGE_SIZE,
        status: statusFilter.value ?? undefined,
        sort: sortBy.value,
      });
      if (requestId !== latestListRequest) return;

      // The page no longer exists (orders changed status since): show the last one instead.
      const { totalPages } = result.pagination;
      if (result.data.length === 0 && totalPages > 0 && page > totalPages) {
        await fetchOrders(totalPages);
        return;
      }

      orders.value = result.data;
      pagination.value = result.pagination;
      hasLoaded.value = true;
      loadError.value = null;
    } catch (error) {
      if (requestId !== latestListRequest) return;
      loadError.value = messageOf(error);
    } finally {
      if (requestId === latestListRequest) isLoading.value = false;
    }
  }

  /** Changes the status filter and starts again from the first page. */
  function setStatusFilter(status: OrderStatus | null): Promise<void> {
    statusFilter.value = status;
    return fetchOrders(1);
  }

  /** Changes the sort order and starts again from the first page. */
  function setSort(sort: OrderSort): Promise<void> {
    sortBy.value = sort;
    return fetchOrders(1);
  }

  /**
   * Creates an order and refreshes the current page (the list is sorted by due
   * date, so the new order's position is the server's call). Rethrows ApiError
   * so the form can show field-level problems.
   */
  async function createOrder(input: NewOrder): Promise<Order> {
    isCreating.value = true;
    try {
      const order = await ordersApi.create(input);
      await announce(`Order #${order.id} created.`);
      await fetchOrders();
      return order;
    } finally {
      isCreating.value = false;
    }
  }

  /** Moves an order to its next status. Returns the updated order, or null on failure. */
  async function advanceStatus(order: Order): Promise<Order | null> {
    const next = NEXT_STEP[order.status];
    if (!next || updatingIds.value.has(order.id)) return null;

    updatingIds.value.add(order.id);
    actionError.value = null;
    try {
      const updated = await ordersApi.updateStatus(order.id, next.status);
      const index = orders.value.findIndex((o) => o.id === updated.id);
      if (index !== -1) orders.value[index] = updated;
      await announce(`Order #${updated.id} moved to ${updated.status}.`);
      return updated;
    } catch (error) {
      actionError.value = messageOf(error);
      // 404/409 mean our copy is stale (deleted or changed elsewhere): reload it.
      if (error instanceof ApiError && (error.status === 404 || error.status === 409)) {
        await fetchOrders();
      }
      return null;
    } finally {
      updatingIds.value.delete(order.id);
    }
  }

  /** Clears then sets the message so a repeated message is still announced. */
  async function announce(message: string): Promise<void> {
    notice.value = '';
    await nextTick();
    notice.value = message;
  }

  return {
    orders,
    pagination,
    statusFilter,
    sortBy,
    isLoading,
    hasLoaded,
    loadError,
    isCreating,
    updatingIds,
    actionError,
    notice,
    isEmpty,
    fetchOrders,
    setStatusFilter,
    setSort,
    createOrder,
    advanceStatus,
  };
});
