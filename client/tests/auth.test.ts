import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App.vue';
import type { Order, OrderPage } from '../src/domain/order';
import { SESSION_KEY } from '../src/stores/auth';
import { clearView, openView, signIn } from './session';

const order: Order = {
  id: 1,
  productName: 'Gearbox G-90',
  quantity: 40,
  status: 'Pending',
  dueDate: '2030-07-01',
  createdAt: '2030-06-01T00:00:00.000Z',
  updatedAt: '2030-06-01T00:00:00.000Z',
  priorityScore: 45,
  priorityLabel: 'Medium',
};
const onePage: OrderPage = {
  data: [order],
  pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
};

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

/** A fake API: login accepts demo / demo-password; orders need the token it issues. */
function stubApi() {
  const fetchMock = vi.fn((url: string, init: RequestInit = {}) => {
    if (url === '/api/auth/login') {
      const { username, password } = JSON.parse(String(init.body)) as Record<string, string>;
      return username === 'demo' && password === 'demo-password'
        ? json({
            token: 'jwt-123',
            tokenType: 'Bearer',
            expiresIn: 3600,
            user: { id: 1, username },
          })
        : json(
            { error: { code: 'INVALID_CREDENTIALS', message: 'Invalid username or password' } },
            401,
          );
    }
    const auth = (init.headers as Record<string, string>).Authorization;
    return auth === 'Bearer jwt-123' || auth === 'Bearer test-token'
      ? json(onePage)
      : json({ error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token' } }, 401);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

enableAutoUnmount(afterEach);
afterEach(() => {
  sessionStorage.clear();
  clearView();
});
const mountApp = () =>
  mount(App, { global: { plugins: [createPinia()] }, attachTo: document.body });

async function logIn(wrapper: ReturnType<typeof mountApp>, username: string, password: string) {
  await wrapper.get('#username').setValue(username);
  await wrapper.get('#password').setValue(password);
  await wrapper.get('form').trigger('submit');
  await flushPromises();
}

describe('authentication', () => {
  it('shows only the login page until the user logs in, without calling the orders API', async () => {
    const fetchMock = stubApi();

    const wrapper = mountApp();
    await flushPromises();

    expect(wrapper.get('h1').text()).toBe('Log in');
    expect(wrapper.find('table').exists()).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(document.activeElement?.id).toBe('username');
  });

  it('logs in, then sends the token with every orders request', async () => {
    const fetchMock = stubApi();
    openView('orders');
    const wrapper = mountApp();

    await logIn(wrapper, 'demo', 'demo-password');

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/orders?page=1&pageSize=20&sort=dueDate',
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer jwt-123' }),
      }),
    );
    expect(wrapper.find('tbody').text()).toContain('Gearbox G-90');
    expect(wrapper.text()).toContain('Signed in as demo');
    expect(document.activeElement?.id).toBe('main');
    // Survives a page refresh, for this tab only.
    expect(JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? '{}')).toMatchObject({
      token: 'jwt-123',
      username: 'demo',
    });
  });

  it('shows an error for a wrong password and stays on the login page', async () => {
    stubApi();
    const wrapper = mountApp();

    await logIn(wrapper, 'demo', 'wrong-password');

    expect(wrapper.get('[role="alert"]').text()).toBe('Invalid username or password');
    expect((wrapper.get('#password').element as HTMLInputElement).value).toBe('');
    expect(document.activeElement?.id).toBe('password');
    expect(wrapper.find('table').exists()).toBe(false);
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('logs out and asks to log in again when the API answers 401', async () => {
    stubApi();
    signIn('tester', 'expired-token');

    const wrapper = mountApp();
    await flushPromises();

    expect(wrapper.find('table').exists()).toBe(false);
    expect(wrapper.get('h1').text()).toBe('Log in');
    expect(wrapper.text()).toContain('Your session has expired. Please log in again.');
    expect(wrapper.text()).not.toContain('Signed in as');
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('logs out from the header and forgets the loaded orders', async () => {
    stubApi();
    signIn();
    openView('orders');
    const wrapper = mountApp();
    await flushPromises();
    expect(wrapper.find('tbody').text()).toContain('Gearbox G-90');

    await wrapper.get('.user__logout').trigger('click');
    await flushPromises();

    expect(wrapper.get('h1').text()).toBe('Log in');
    expect(wrapper.text()).not.toContain('Gearbox G-90');
    expect(wrapper.text()).not.toContain('session has expired');
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
  });
});
