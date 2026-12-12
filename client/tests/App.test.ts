import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import App from '../src/App.vue';
import type { Order, OrderPage } from '../src/domain/order';

const order: Order = {
  id: 1,
  productName: 'Gearbox G-90',
  quantity: 40,
  status: 'Pending',
  dueDate: '2030-07-01',
  createdAt: '2030-06-01T00:00:00.000Z',
  updatedAt: '2030-06-01T00:00:00.000Z',
};

function page(orders: Order[]): OrderPage {
  return {
    data: orders,
    pagination: { page: 1, pageSize: 20, total: orders.length, totalPages: orders.length ? 1 : 0 },
  };
}

function stubFetch(response: () => Promise<Response>) {
  const fetchMock = vi.fn(response);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

const mountApp = () => mount(App, { global: { plugins: [createPinia()] } });

describe('App', () => {
  it('shows a loading state, then the orders', async () => {
    const fetchMock = stubFetch(() => json(page([order])));

    const wrapper = mountApp();
    await nextTick();
    expect(wrapper.text()).toContain('Loading orders…');

    await flushPromises();

    expect(fetchMock).toHaveBeenCalledWith('/api/orders?page=1&pageSize=20', expect.anything());
    expect(wrapper.find('tbody').text()).toContain('Gearbox G-90');
    expect(wrapper.text()).not.toContain('Loading orders…');
  });

  it('shows an empty state when there are no orders', async () => {
    stubFetch(() => json(page([])));

    const wrapper = mountApp();
    await flushPromises();

    expect(wrapper.text()).toContain('No production orders yet');
    expect(wrapper.find('table').exists()).toBe(false);
  });

  it('shows an error with a retry button when loading fails', async () => {
    const fetchMock = stubFetch(() => Promise.reject(new TypeError('Failed to fetch')));

    const wrapper = mountApp();
    await flushPromises();

    const alert = wrapper.get('[role="alert"]');
    expect(alert.text()).toContain('Could not reach the server');

    fetchMock.mockImplementation(() => json(page([order])));
    await alert.get('button').trigger('click');
    await flushPromises();

    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    expect(wrapper.find('tbody').text()).toContain('Gearbox G-90');
  });
});
