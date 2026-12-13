import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App.vue';
import type { Order, OrderStatus } from '../src/domain/order';
import { clearView, signIn } from './session';

let nextId = 1;
function makeOrder(status: OrderStatus, dueDate: string): Order {
  const id = nextId++;
  return {
    id,
    productName: `Part ${id}`,
    quantity: 10,
    status,
    dueDate,
    createdAt: '2020-01-01T00:00:00.000Z',
    updatedAt: '2020-01-01T00:00:00.000Z',
    priorityScore: 50,
    priorityLabel: 'Medium',
  };
}

/** A fake orders API that filters by status, sorts by due date and pages like the real one. */
function stubOrdersApi(orders: Order[]) {
  const fetchMock = vi.fn((url: string) => {
    const params = new URL(url, 'http://test').searchParams;
    const status = params.get('status');
    const page = Number(params.get('page') ?? 1);
    const pageSize = Number(params.get('pageSize') ?? 20);
    const matching = orders
      .filter((o) => !status || o.status === status)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.id - b.id);
    const body = {
      data: matching.slice((page - 1) * pageSize, page * pageSize),
      pagination: {
        page,
        pageSize,
        total: matching.length,
        totalPages: Math.ceil(matching.length / pageSize),
      },
    };
    return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

enableAutoUnmount(afterEach);
afterEach(() => {
  sessionStorage.clear();
  clearView();
});
function mountApp() {
  signIn('Ada Lovelace');
  return mount(App, { global: { plugins: [createPinia()] }, attachTo: document.body });
}

const cardValues = (wrapper: ReturnType<typeof mountApp>) =>
  Object.fromEntries(
    wrapper
      .findAll('.summary__card')
      .map((c) => [c.get('.summary__label').text(), c.get('.summary__value').text()]),
  );

describe('dashboard summary cards', () => {
  it('counts total, pending, in progress and overdue orders from the API', async () => {
    stubOrdersApi([
      makeOrder('Pending', '2020-01-01'), // overdue
      makeOrder('Pending', '2020-02-01'), // overdue
      makeOrder('Pending', '2999-01-01'),
      makeOrder('In Progress', '2020-03-01'), // overdue
      makeOrder('Completed', '2020-01-01'), // late, but completed: not overdue
    ]);

    const wrapper = mountApp();
    await flushPromises();

    expect(cardValues(wrapper)).toEqual({
      'Total orders': '5',
      Pending: '3',
      'In progress': '1',
      Overdue: '3',
    });
    expect(wrapper.text()).toContain('1 completed');
    expect(wrapper.get('.summary__card--danger').text()).toContain('Overdue');
  });

  it('keeps counting overdue orders past the first page of 100', async () => {
    const late = Array.from({ length: 130 }, () => makeOrder('Pending', '2020-01-01'));
    const fetchMock = stubOrdersApi([...late, makeOrder('Pending', '2999-01-01')]);

    const wrapper = mountApp();
    await flushPromises();

    expect(cardValues(wrapper)).toMatchObject({ Pending: '131', Overdue: '130' });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/orders?page=2&pageSize=100&status=Pending&sort=dueDate',
      expect.anything(),
    );
  });
});

describe('app shell', () => {
  it('shows the user as initials and name, and "New order" opens the form', async () => {
    stubOrdersApi([]);
    const wrapper = mountApp();
    await flushPromises();

    expect(wrapper.get('.user__avatar').text()).toBe('AL');
    expect(wrapper.get('.user__name').text()).toBe('Signed in as Ada Lovelace');

    const newOrder = wrapper.findAll('.topbar button').find((b) => b.text() === 'New order');
    await newOrder!.trigger('click');
    await flushPromises();
    // From the Dashboard it opens the Orders view, ready to type.
    expect(wrapper.get('h1').text()).toBe('Production orders');
    expect(document.activeElement?.id).toBe('productName');
  });

  it('opens and closes the small-screen menu by button and Escape', async () => {
    stubOrdersApi([]);
    const wrapper = mountApp();
    await flushPromises();
    const button = wrapper.get('.sidebar__menu-button');
    const nav = wrapper.get('#sidebar-nav');

    expect(button.attributes('aria-expanded')).toBe('false');
    await button.trigger('click');
    expect(button.attributes('aria-expanded')).toBe('true');
    expect(nav.classes()).toContain('is-open');

    await nav.get('a').trigger('keydown', { key: 'Escape' });
    expect(button.attributes('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button.element);
  });

  it('switches between the Dashboard and Orders tabs, and Back returns', async () => {
    stubOrdersApi([makeOrder('Pending', '2999-01-01')]);
    const wrapper = mountApp();
    await flushPromises();
    const tab = (name: string) => wrapper.findAll('#sidebar-nav a').find((a) => a.text() === name)!;

    // Dashboard is the default: summary and "Needs attention", no table or form.
    expect(wrapper.findAll('#sidebar-nav a').map((a) => a.text())).toEqual(['Dashboard', 'Orders']);
    expect(tab('Dashboard').attributes('aria-current')).toBe('page');
    expect(wrapper.get('h1').text()).toBe('Overview');
    expect(wrapper.find('.summary').exists()).toBe(true);
    expect(wrapper.find('table').exists()).toBe(false);

    await tab('Orders').trigger('click');
    await flushPromises();
    expect(tab('Orders').attributes('aria-current')).toBe('page');
    expect(tab('Dashboard').attributes('aria-current')).toBeUndefined();
    expect(wrapper.get('h1').text()).toBe('Production orders');
    expect(document.activeElement).toBe(wrapper.get('h1').element);
    expect(wrapper.find('table').exists()).toBe(true);
    expect(wrapper.find('#productName').exists()).toBe(true);
    expect(wrapper.find('.summary').exists()).toBe(false);
    expect(window.location.hash).toBe('#orders');

    // The browser's Back button returns to the address the app opened on, with no hash.
    history.replaceState(null, '', window.location.pathname);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await flushPromises();
    expect(wrapper.get('h1').text()).toBe('Overview');
  });
});

describe('orders view on a phone', () => {
  it('puts the order list before the form, and "New order" opens the collapsed form', async () => {
    // Pretend the screen is phone-sized: (max-width: 640px) matches.
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query === '(max-width: 640px)',
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    stubOrdersApi([makeOrder('Pending', '2999-01-01')]);
    const wrapper = mountApp();
    await flushPromises();
    await wrapper
      .findAll('.topbar button')
      .find((b) => b.text() === 'New order')!
      .trigger('click');
    await flushPromises();

    const sections = wrapper
      .findAll('.content > section')
      .map((s) => s.attributes('aria-labelledby'));
    expect(sections).toEqual(['orders-heading', 'new-order-heading']);
    expect(wrapper.get('.order-form__toggle').attributes('aria-expanded')).toBe('true');
    expect(document.activeElement?.id).toBe('productName');
  });
});

describe('small-screen extras', () => {
  it('labels overdue orders "Overdue" on the order cards and in Needs attention', async () => {
    const late = makeOrder('Pending', '2020-01-01');
    const onTime = makeOrder('In Progress', '2999-01-01');
    const lateButDone = makeOrder('Completed', '2020-01-01');
    stubOrdersApi([late, onTime, lateButDone]);
    const wrapper = mountApp();
    await flushPromises();

    const attention = wrapper.findAll('.attention__item');
    expect(attention.map((i) => i.find('.overdue-badge').exists())).toEqual([true, false]);

    await wrapper
      .findAll('#sidebar-nav a')
      .find((a) => a.text() === 'Orders')!
      .trigger('click');
    await flushPromises();
    const rows = wrapper.findAll('tbody tr');
    const flagged = rows
      .filter((r) => r.find('.overdue-badge').exists())
      .map((r) => r.get('.product').text());
    expect(flagged).toEqual([late.productName]);
    // In the status cell, so screen readers hear "Pending, Overdue" under the Status column.
    expect(
      rows
        .find((r) => r.text().includes(late.productName))!
        .get('.cell-status')
        .text(),
    ).toBe('Pending, Overdue');
  });

  it('has the user and Log out in the menu', async () => {
    stubOrdersApi([]);
    const wrapper = mountApp();
    await flushPromises();
    const user = wrapper.get('#sidebar-nav .sidebar__user');

    expect(user.get('.sidebar__avatar').text()).toBe('AL');
    expect(user.get('.sidebar__name').text()).toBe('Signed in as Ada Lovelace');

    await wrapper.get('.sidebar__menu-button').trigger('click');
    await user.get('.sidebar__logout').trigger('click');
    await flushPromises();
    expect(wrapper.get('h1').text()).toBe('Log in');
    expect(sessionStorage.length).toBe(0);
  });
});

describe('needs attention', () => {
  it('lists open orders by priority, and opens Orders sorted by priority', async () => {
    const urgent = {
      ...makeOrder('In Progress', '2020-01-01'),
      priorityScore: 90,
      priorityLabel: 'High' as const,
    };
    const later = {
      ...makeOrder('Pending', '2999-01-01'),
      priorityScore: 20,
      priorityLabel: 'Low' as const,
    };
    const done = {
      ...makeOrder('Completed', '2020-01-01'),
      priorityScore: 0,
      priorityLabel: 'Low' as const,
    };
    const fetchMock = vi.fn((url: string) => {
      const data = url.includes('sort=priority') ? [urgent, later, done] : [];
      const body = {
        data,
        pagination: { page: 1, pageSize: 5, total: data.length, totalPages: 1 },
      };
      return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
    });
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = mountApp();
    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/orders?page=1&pageSize=5&sort=priority',
      expect.anything(),
    );
    const items = wrapper.findAll('.attention__item');
    // Completed orders are left out.
    expect(items.map((i) => i.get('.attention__name').text())).toEqual([
      `#${urgent.id} ${urgent.productName}`,
      `#${later.id} ${later.productName}`,
    ]);
    expect(items[0]!.text()).toContain('High priority, score 90');

    await wrapper.get('.attention button').trigger('click');
    await flushPromises();
    expect(wrapper.get('h1').text()).toBe('Production orders');
    expect((wrapper.get('#sort-by').element as HTMLSelectElement).value).toBe('priority');
  });
});
