import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import OrderTable from '../src/components/OrderTable.vue';
import type { Order, OrderStatus } from '../src/domain/order';
import { useOrdersStore } from '../src/stores/orders';

/** 25 orders: ids 1-25, every third one In Progress, none Completed; order 7 scores highest. */
function makeOrders(): Order[] {
  return Array.from({ length: 25 }, (_, i) => ({
    id: i + 1,
    productName: `Part ${i + 1}`,
    quantity: 10,
    status: ((i + 1) % 3 === 0 ? 'In Progress' : 'Pending') as OrderStatus,
    dueDate: `2030-07-${String(i + 1).padStart(2, '0')}`,
    createdAt: '2030-06-01T00:00:00.000Z',
    updatedAt: '2030-06-01T00:00:00.000Z',
    priorityScore: i + 1 === 7 ? 99 : 50 - i,
    priorityLabel: (i + 1 === 7 ? 'High' : 'Medium') as Order['priorityLabel'],
  }));
}

/** A fake GET /api/orders that filters and paginates like the real server. */
function fakeApi(db: Order[]) {
  return vi.fn(async (input: string) => {
    const url = new URL(input, 'http://localhost');
    const status = url.searchParams.get('status');
    const page = Number(url.searchParams.get('page'));
    const pageSize = Number(url.searchParams.get('pageSize'));
    const matching = db.filter((o) => !status || o.status === status);
    if (url.searchParams.get('sort') === 'priority') {
      matching.sort((a, b) => b.priorityScore - a.priorityScore);
    }
    const body = {
      data: matching.slice((page - 1) * pageSize, page * pageSize),
      pagination: {
        page,
        pageSize,
        total: matching.length,
        totalPages: Math.ceil(matching.length / pageSize),
      },
    };
    return new Response(JSON.stringify(body), { status: 200 });
  });
}

enableAutoUnmount(afterEach);

let db: Order[];
let api: ReturnType<typeof fakeApi>;

async function mountTable() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const wrapper = mount(OrderTable, { global: { plugins: [pinia] }, attachTo: document.body });
  await useOrdersStore().fetchOrders();
  await flushPromises();
  return wrapper;
}

const lastQuery = () => new URL(String(api.mock.lastCall?.[0]), 'http://localhost').searchParams;
const rowIds = (wrapper: Awaited<ReturnType<typeof mountTable>>) =>
  wrapper.findAll('tbody tr').map((tr) => tr.get('td').text());

beforeEach(() => {
  db = makeOrders();
  api = fakeApi(db);
  vi.stubGlobal('fetch', api);
});

describe('OrderTable pagination and filtering', () => {
  it('pages through orders with Previous and Next', async () => {
    const wrapper = await mountTable();

    expect(wrapper.findAll('tbody tr')).toHaveLength(20);
    expect(wrapper.get('.orders__count').text()).toBe('25 orders');
    expect(wrapper.get('.pager').text()).toContain('Page 1 of 2');

    await wrapper.get('[aria-label="Next page"]').trigger('click');
    await flushPromises();

    expect(lastQuery().get('page')).toBe('2');
    expect(rowIds(wrapper)).toEqual(['#21', '#22', '#23', '#24', '#25']);
    expect(wrapper.get('[aria-label="Next page"]').attributes('aria-disabled')).toBe('true');

    await wrapper.get('[aria-label="Previous page"]').trigger('click');
    await flushPromises();

    expect(lastQuery().get('page')).toBe('1');
    expect(wrapper.findAll('tbody tr')).toHaveLength(20);
  });

  it('filters by status from the first page', async () => {
    const wrapper = await mountTable();
    await wrapper.get('[aria-label="Next page"]').trigger('click');
    await flushPromises();

    await wrapper.get('#status-filter').setValue('In Progress');
    await flushPromises();

    expect(lastQuery().get('status')).toBe('In Progress');
    expect(lastQuery().get('page')).toBe('1');
    expect(rowIds(wrapper)).toEqual(['#3', '#6', '#9', '#12', '#15', '#18', '#21', '#24']);
    expect(wrapper.get('.orders__count').text()).toBe('8 In Progress orders');
    expect(wrapper.find('.pager').exists()).toBe(false);

    await wrapper.get('#status-filter').setValue('');
    await flushPromises();

    expect(lastQuery().has('status')).toBe(false);
    expect(wrapper.get('.orders__count').text()).toBe('25 orders');
  });

  it('sorts by priority from the first page and marks the sorted column', async () => {
    const wrapper = await mountTable();
    const header = (name: string) => wrapper.findAll('thead th').find((th) => th.text() === name)!;
    expect(header('Due Date').attributes('aria-sort')).toBe('ascending');
    await wrapper.get('[aria-label="Next page"]').trigger('click');
    await flushPromises();

    await wrapper.get('#sort-by').setValue('priority');
    await flushPromises();

    expect(lastQuery().get('sort')).toBe('priority');
    expect(lastQuery().get('page')).toBe('1');
    expect(rowIds(wrapper)[0]).toBe('#7');
    expect(header('Priority').attributes('aria-sort')).toBe('descending');
    expect(header('Due Date').attributes('aria-sort')).toBeUndefined();
    expect(wrapper.get('caption').text()).toContain('sorted by priority, highest first');
  });

  it('says when no orders match and offers to clear the filter', async () => {
    const wrapper = await mountTable();

    await wrapper.get('#status-filter').setValue('Completed');
    await flushPromises();

    expect(wrapper.find('table').exists()).toBe(false);
    expect(wrapper.text()).toContain('No Completed orders.');

    await wrapper.get('.state button').trigger('click');
    await flushPromises();

    expect((wrapper.get('#status-filter').element as HTMLSelectElement).value).toBe('');
    expect(wrapper.findAll('tbody tr')).toHaveLength(20);
    // The button is gone; focus lands on the filter it just reset.
    expect(document.activeElement?.id).toBe('status-filter');
  });

  it('falls back to the last page when the current page no longer exists', async () => {
    const wrapper = await mountTable();
    await wrapper.get('[aria-label="Next page"]').trigger('click');
    await flushPromises();

    db.splice(20); // Page 2 empties out, as if orders left this view elsewhere.
    await useOrdersStore().fetchOrders();
    await flushPromises();

    expect(useOrdersStore().pagination.page).toBe(1);
    expect(wrapper.findAll('tbody tr')).toHaveLength(20);
  });
});
