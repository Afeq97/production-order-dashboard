import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import OrderTable from '../src/components/OrderTable.vue';
import type { Order } from '../src/domain/order';
import { useOrdersStore } from '../src/stores/orders';

const mockOrders: Order[] = [
  {
    id: 1,
    productName: 'Gearbox Assembly G-90',
    quantity: 40,
    status: 'Pending',
    dueDate: '2030-07-01',
    createdAt: '2030-06-01T00:00:00.000Z',
    updatedAt: '2030-06-01T00:00:00.000Z',
    priorityScore: 86,
    priorityLabel: 'High',
  },
  {
    id: 2,
    productName: 'Steel Bracket SB-14',
    quantity: 1200,
    status: 'In Progress',
    dueDate: '2030-07-15',
    createdAt: '2030-06-01T00:00:00.000Z',
    updatedAt: '2030-06-02T00:00:00.000Z',
    priorityScore: 52,
    priorityLabel: 'Medium',
  },
  {
    id: 3,
    productName: 'Hydraulic Valve HV-3',
    quantity: 80,
    status: 'Completed',
    dueDate: '2030-08-01',
    createdAt: '2030-06-01T00:00:00.000Z',
    updatedAt: '2030-06-03T00:00:00.000Z',
    priorityScore: 0,
    priorityLabel: 'Low',
  },
];

describe('OrderTable', () => {
  it('renders a row for each order with its details and next action', () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const store = useOrdersStore();
    store.$patch({
      orders: mockOrders,
      hasLoaded: true,
      pagination: { page: 1, pageSize: 20, total: 3, totalPages: 1 },
    });

    const wrapper = mount(OrderTable, { global: { plugins: [pinia] } });

    const headers = wrapper.findAll('thead th').map((th) => th.text());
    expect(headers).toEqual([
      'Order ID',
      'Product Name',
      'Quantity',
      'Status',
      'Priority',
      'Due Date',
      'Action',
    ]);

    const rows = wrapper.findAll('tbody tr');
    expect(rows).toHaveLength(3);

    const cells = rows[0]!.findAll('td');
    expect(cells[0]!.text()).toBe('#1');
    expect(cells[1]!.text()).toBe('Gearbox Assembly G-90');
    expect(cells[2]!.text()).toBe('40');
    expect(cells[3]!.text()).toBe('Pending');
    // The priority badge shows label and score; screen readers also hear what they mean.
    const badge = cells[4]!.get('.priority-badge');
    expect(badge.classes()).toContain('priority-badge--high');
    expect(badge.text()).toBe('High priority, score 86');
    expect(cells[5]!.get('time').attributes('datetime')).toBe('2030-07-01');
    expect(rows[2]!.get('.priority-badge').text()).toBe('Low priority, score 0');

    // Each row offers the next allowed step; Completed has none.
    expect(rows[0]!.get('button').text()).toBe('Start');
    expect(rows[1]!.get('button').text()).toBe('Complete');
    expect(rows[2]!.find('button').exists()).toBe(false);
    expect(rows[2]!.text()).toContain('Done');
  });
});
