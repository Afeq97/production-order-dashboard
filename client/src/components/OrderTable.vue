<script setup lang="ts">
import { computed, nextTick, useTemplateRef } from 'vue';
import {
  NEXT_STEP,
  ORDER_STATUSES,
  type Order,
  type OrderSort,
  type OrderStatus,
} from '../domain/order';
import { isOverdue } from '../domain/order';
import { todayUtcIsoDate } from '../domain/orderValidation';
import { useOrdersStore } from '../stores/orders';
import OverdueBadge from './OverdueBadge.vue';
import PriorityBadge from './PriorityBadge.vue';
import StatusBadge from './StatusBadge.vue';

const store = useOrdersStore();
const heading = useTemplateRef<HTMLHeadingElement>('heading');
const filterSelect = useTemplateRef<HTMLSelectElement>('filterSelect');

const quantityFormat = new Intl.NumberFormat();
// Due dates are calendar dates; format in UTC so no timezone shifts the day.
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

const formatDate = (isoDate: string) => dateFormat.format(new Date(`${isoDate}T00:00:00Z`));

const page = computed(() => store.pagination.page);
const totalPages = computed(() => Math.max(store.pagination.totalPages, 1));
const showTable = computed(() => store.orders.length > 0);

const countLabel = computed(() => {
  const { total } = store.pagination;
  const noun = total === 1 ? 'order' : 'orders';
  return store.statusFilter ? `${total} ${store.statusFilter} ${noun}` : `${total} ${noun}`;
});

const SORT_LABELS: Record<OrderSort, string> = {
  dueDate: 'Due date',
  priority: 'Priority (AI score)',
};

const caption = computed(() => {
  const filter = store.statusFilter ? ` with status ${store.statusFilter}` : '';
  const sort =
    store.sortBy === 'priority' ? 'by priority, highest first' : 'by due date, earliest first';
  return `Production orders${filter}, sorted ${sort}. Page ${page.value} of ${totalPages.value}.`;
});

/** aria-sort for a column header: tells screen readers which column the list is sorted by. */
function ariaSort(column: OrderSort): 'ascending' | 'descending' | undefined {
  if (store.sortBy !== column) return undefined;
  return column === 'priority' ? 'descending' : 'ascending';
}

function onSortChange(event: Event): void {
  void store.setSort((event.target as HTMLSelectElement).value as OrderSort);
}

function onFilterChange(event: Event): void {
  const value = (event.target as HTMLSelectElement).value;
  void store.setStatusFilter(value === '' ? null : (value as OrderStatus));
}

function actionLabel(order: Order): string {
  const next = NEXT_STEP[order.status];
  if (!next) return '';
  if (store.updatingIds.has(order.id)) return `Updating order #${order.id}`;
  return `${next.action} order #${order.id}, ${order.productName}: move to ${next.status}`;
}

async function advance(order: Order, event: MouseEvent): Promise<void> {
  const button = event.currentTarget as HTMLElement;
  const hadFocus = document.activeElement === button;
  const updated = await store.advanceStatus(order);

  // The button disappears once an order is final; keep keyboard focus in the row.
  if (updated && hadFocus && !NEXT_STEP[updated.status]) {
    await nextTick();
    document.getElementById(`order-${updated.id}-final`)?.focus();
  }
}

// Both buttons below disappear once they succeed. Move focus somewhere useful
// instead of letting it fall back to the top of the page.
async function retryLoad(): Promise<void> {
  await store.fetchOrders();
  if (!store.loadError) {
    await nextTick();
    heading.value?.focus();
  }
}

async function showAllOrders(): Promise<void> {
  await store.setStatusFilter(null);
  await nextTick();
  filterSelect.value?.focus();
}

function goToPage(target: number): void {
  if (target < 1 || target > totalPages.value || store.isLoading) return;
  void store.fetchOrders(target);
}
</script>

<template>
  <section class="card orders" aria-labelledby="orders-heading">
    <div class="orders__header">
      <h2 id="orders-heading" ref="heading" tabindex="-1">Orders</h2>
      <div class="orders__filter">
        <label for="status-filter">Status</label>
        <select
          id="status-filter"
          ref="filterSelect"
          :value="store.statusFilter ?? ''"
          @change="onFilterChange"
        >
          <option value="">All statuses</option>
          <option v-for="status in ORDER_STATUSES" :key="status" :value="status">
            {{ status }}
          </option>
        </select>
      </div>
      <div class="orders__filter">
        <label for="sort-by">Sort by</label>
        <select id="sort-by" :value="store.sortBy" @change="onSortChange">
          <option v-for="(label, value) in SORT_LABELS" :key="value" :value="value">
            {{ label }}
          </option>
        </select>
      </div>
      <!-- Polite live region: announces the new total when the filter or page changes. -->
      <p v-if="store.hasLoaded" class="orders__count" aria-live="polite">{{ countLabel }}</p>
    </div>

    <div v-if="store.loadError" class="notice notice--error" role="alert">
      <p>Couldn’t load orders. {{ store.loadError }}</p>
      <button type="button" class="button button--secondary" @click="retryLoad">Try again</button>
    </div>

    <p v-if="store.actionError" class="notice notice--error" role="alert">
      {{ store.actionError }}
    </p>

    <p v-if="!store.hasLoaded && store.isLoading" class="state" role="status">Loading orders…</p>

    <template v-else-if="store.isEmpty && !store.loadError">
      <div v-if="store.statusFilter" class="state">
        <p>No {{ store.statusFilter }} orders.</p>
        <button type="button" class="button button--secondary" @click="showAllOrders">
          Show all orders
        </button>
      </div>
      <p v-else class="state">No production orders yet. Create the first one with the form.</p>
    </template>

    <template v-if="showTable">
      <div class="table-wrap">
        <!-- Explicit roles keep table semantics when small screens restyle rows as cards. -->
        <table class="orders-table" role="table" :aria-busy="store.isLoading">
          <caption class="visually-hidden">
            {{
              caption
            }}
          </caption>
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader">Order ID</th>
              <th scope="col" role="columnheader">Product Name</th>
              <th scope="col" role="columnheader" class="numeric">Quantity</th>
              <th scope="col" role="columnheader">Status</th>
              <th scope="col" role="columnheader" :aria-sort="ariaSort('priority')">Priority</th>
              <th scope="col" role="columnheader" :aria-sort="ariaSort('dueDate')">Due Date</th>
              <th scope="col" role="columnheader">Action</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            <tr v-for="order in store.orders" :key="order.id" role="row">
              <td role="cell" class="cell-id">#{{ order.id }}</td>
              <td role="cell" class="product">
                {{ order.productName }}
              </td>
              <td role="cell" class="numeric cell-qty">
                {{ quantityFormat.format(order.quantity) }}
              </td>
              <td role="cell" class="cell-status">
                <StatusBadge :status="order.status" />
                <!-- Today is read on each render, so it rolls over at midnight UTC. -->
                <OverdueBadge v-if="isOverdue(order, todayUtcIsoDate())" />
              </td>
              <td role="cell" class="cell-priority">
                <PriorityBadge :label="order.priorityLabel" :score="order.priorityScore" />
              </td>
              <td role="cell" class="cell-due">
                <time :datetime="order.dueDate">{{ formatDate(order.dueDate) }}</time>
              </td>
              <td role="cell" class="cell-action">
                <button
                  v-if="NEXT_STEP[order.status]"
                  type="button"
                  class="button button--small"
                  :aria-label="actionLabel(order)"
                  :aria-disabled="store.updatingIds.has(order.id)"
                  @click="advance(order, $event)"
                >
                  {{
                    store.updatingIds.has(order.id) ? 'Updating…' : NEXT_STEP[order.status]?.action
                  }}
                </button>
                <span v-else :id="`order-${order.id}-final`" class="final" tabindex="-1">
                  Done<span class="visually-hidden">: order #{{ order.id }} is completed</span>
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <nav v-if="totalPages > 1" class="pager" aria-label="Orders pages">
        <button
          type="button"
          class="button button--secondary"
          aria-label="Previous page"
          :aria-disabled="page <= 1"
          @click="goToPage(page - 1)"
        >
          Previous
        </button>
        <span aria-current="page">Page {{ page }} of {{ totalPages }}</span>
        <button
          type="button"
          class="button button--secondary"
          aria-label="Next page"
          :aria-disabled="page >= totalPages"
          @click="goToPage(page + 1)"
        >
          Next
        </button>
      </nav>
    </template>
  </section>
</template>

<style scoped>
.orders {
  padding: 0;
  overflow: hidden;
}

.orders__header {
  padding: 1rem 1.25rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1.5rem;
}

.orders__header h2 {
  margin: 0;
}

.orders__filter {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.orders__filter label {
  font-size: 0.875rem;
  font-weight: 600;
}

.orders__filter select {
  min-height: 2.25rem;
  padding: 0.25rem 0.5rem;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-small);
  font: inherit;
  color: inherit;
  background: var(--color-surface);
}

.orders__count {
  margin: 0 0 0 auto;
  font-size: 0.875rem;
  color: var(--color-muted);
}

.orders > .notice {
  margin: 0 1.25rem 1rem;
}

.state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  margin: 0 1.25rem 1.25rem;
  padding: 2rem 1rem;
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-small);
  color: var(--color-muted);
  text-align: center;
}

.table-wrap {
  overflow-x: auto;
  border-top: 1px solid var(--color-border);
}

.orders-table {
  width: 100%;
  border-collapse: collapse;
}

.orders-table[aria-busy='true'] tbody {
  opacity: 0.6;
}

th,
td {
  padding: 0.75rem 1.25rem;
  border-bottom: 1px solid var(--color-border);
  text-align: left;
  vertical-align: middle;
}

th {
  padding-block: 0.625rem;
  background: var(--color-surface);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--color-muted);
  white-space: nowrap;
}

tbody tr:last-child td {
  border-bottom: none;
}

tbody tr:hover {
  background: var(--color-surface-alt);
}

.numeric {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.product {
  font-weight: 600;
  overflow-wrap: anywhere;
}

/* Keep "11 Dec 2026" on one line; product names wrap instead. */
time {
  white-space: nowrap;
}

.final {
  color: var(--color-muted);
}

/* The Overdue label is for the small-screen cards only: the desktop table is unchanged. */
.cell-status :deep(.overdue-badge) {
  display: none;
}

.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  padding: 1rem 1.25rem;
  border-top: 1px solid var(--color-border);
}

/*
 * Small screens: each row becomes a compact card. The cells keep their table
 * roles, so screen readers still hear each column's header; only the layout
 * changes:
 *   Product name                     #id
 *   [Status] [Priority]
 *   Qty 750 · Due 15 Dec 2026     [Start]
 */
@media (max-width: 640px) {
  /* The rows become the cards, so the section itself loses its card look. */
  .orders {
    overflow: visible;
    border: none;
    background: none;
    box-shadow: none;
  }

  /* Heading and count on one line, the two dropdowns side by side below. */
  .orders__header {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem 0.75rem;
    padding: 0 0 0.75rem;
  }

  .orders__count {
    grid-row: 1;
    grid-column: 2;
    justify-self: end;
    margin: 0;
  }

  .orders__filter {
    flex-direction: column;
    align-items: stretch;
    gap: 0.25rem;
    min-width: 0;
  }

  .orders__filter label {
    font-size: 0.75rem;
    color: var(--color-muted);
  }

  .orders__filter select {
    width: 100%;
    min-height: 2.75rem;
  }

  .pager {
    padding-inline: 0;
    border-top: none;
  }

  .pager .button {
    min-height: 2.75rem;
  }

  .orders > .notice,
  .state {
    margin-inline: 0;
  }

  .table-wrap {
    overflow: visible;
    border: none;
  }

  thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  .orders-table,
  tbody {
    display: block;
  }

  tr {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.75rem;
    padding: 0.875rem 1rem;
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    background: var(--color-surface);
    box-shadow: var(--shadow-card);
  }

  tbody tr:hover {
    background: var(--color-surface);
  }

  td,
  tbody tr:last-child td {
    display: block;
    padding: 0;
    border: none;
    text-align: left;
  }

  /*
   * Line breaks are forced rather than left to chance: the product name's
   * width leaves room only for the id, and an empty full-width item (::after)
   * ends the badge line.
   */

  /* Line 1: product name, with the id small and grey at the right. */
  .product {
    flex: 1 1 calc(100% - 4rem);
    order: 1;
    min-width: 0;
    font-weight: 700;
  }

  .cell-id {
    order: 2;
    font-size: 0.8125rem;
    color: var(--color-muted);
  }

  .cell-id {
    flex: 0 0 auto;
    text-align: right;
  }

  /* Line 2: the badges (status, plus Overdue when it applies, then priority). */
  .cell-status {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    order: 3;
  }

  .cell-status :deep(.overdue-badge) {
    display: inline-block;
  }

  .cell-priority {
    order: 4;
  }

  tr::after {
    content: '';
    flex-basis: 100%;
    order: 5;
    height: 0;
    margin-top: -0.5rem; /* cancel the extra row gap this empty line adds */
  }

  /* Line 3: "Qty 750 · Due 15 Dec 2026", with the action at the right. */
  .cell-qty,
  .cell-due {
    font-size: 0.875rem;
    color: var(--color-muted);
  }

  .cell-qty {
    order: 6;
  }

  .cell-due {
    order: 7;
  }

  /* Visible words only: screen readers already hear each cell's column header. */
  .cell-qty::before {
    content: 'Qty ';
    content: 'Qty ' / '';
  }

  .cell-due::before {
    content: '· Due ';
    content: '· Due ' / '';
  }

  .cell-action {
    order: 8;
    margin-left: auto;
  }

  .cell-action .button {
    min-width: 6.5rem;
    min-height: 2.75rem;
  }
}
</style>
