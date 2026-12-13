import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, describe, expect, it, vi } from 'vitest';
import OrderForm from '../src/components/OrderForm.vue';

// Real timers again after every test, even one that fails partway.
afterEach(() => {
  vi.useRealTimers();
});

describe('OrderForm', () => {
  it('shows a validation error for quantity 0 and does not submit', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const wrapper = mount(OrderForm, { global: { plugins: [createPinia()] } });

    await wrapper.get('#productName').setValue('Gearbox Assembly G-90');
    await wrapper.get('#quantity').setValue('0');
    await wrapper.get('#dueDate').setValue('2999-01-01');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    const quantity = wrapper.get('#quantity');
    expect(wrapper.get('#quantity-error').text()).toContain('Quantity must be at least 1.');
    expect(quantity.attributes('aria-invalid')).toBe('true');
    expect(quantity.attributes('aria-describedby')).toBe('quantity-error');
    // The other fields are valid, so only quantity is flagged.
    expect(wrapper.findAll('.field__error')).toHaveLength(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows a field error only after the user has typed in it or submitted', async () => {
    vi.stubGlobal('fetch', vi.fn());
    const wrapper = mount(OrderForm, { global: { plugins: [createPinia()] } });

    // Tabbing past the empty fields flags nothing.
    for (const id of ['#productName', '#quantity', '#dueDate']) {
      await wrapper.get(id).trigger('focus');
      await wrapper.get(id).trigger('blur');
    }
    expect(wrapper.findAll('.field__error')).toHaveLength(0);
    expect(wrapper.find('[aria-invalid="true"]').exists()).toBe(false);

    // Typing an invalid value shows its error once the field is left, and only for that field.
    await wrapper.get('#quantity').setValue('0');
    expect(wrapper.find('#quantity-error').exists()).toBe(false);
    await wrapper.get('#quantity').trigger('blur');
    expect(wrapper.get('#quantity-error').text()).toContain('Quantity must be at least 1.');
    expect(wrapper.findAll('.field__error')).toHaveLength(1);

    // Submitting shows every remaining error.
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(wrapper.find('#productName-error').exists()).toBe(true);
    expect(wrapper.find('#dueDate-error').exists()).toBe(true);
    expect(wrapper.findAll('.field__error')).toHaveLength(3);
  });

  it('has a toggle (shown on small screens) that opens the form and moves to the first field', async () => {
    vi.stubGlobal('fetch', vi.fn());
    const wrapper = mount(OrderForm, {
      global: { plugins: [createPinia()] },
      attachTo: document.body,
    });
    const toggle = wrapper.get('.order-form__toggle');

    expect(toggle.attributes('aria-expanded')).toBe('false');
    expect(toggle.attributes('aria-controls')).toBe('new-order-body');
    expect(wrapper.find('#new-order-body').exists()).toBe(true);

    await toggle.trigger('click');
    await flushPromises();
    expect(toggle.attributes('aria-expanded')).toBe('true');
    expect(wrapper.classes()).toContain('is-expanded');
    expect(document.activeElement?.id).toBe('productName');

    await toggle.trigger('click');
    expect(toggle.attributes('aria-expanded')).toBe('false');
    wrapper.unmount();
  });

  it('uses the current UTC date even after the page has been open past midnight', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2030-03-10T23:50:00Z'));
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const wrapper = mount(OrderForm, { global: { plugins: [createPinia()] } });

    await wrapper.get('#productName').setValue('Late shift part');
    await wrapper.get('#quantity').setValue('3');
    await wrapper.get('#dueDate').setValue('2030-03-10');
    expect(wrapper.get('#dueDate').attributes('min')).toBe('2030-03-10');

    vi.setSystemTime(new Date('2030-03-11T00:10:00Z')); // midnight UTC passes
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(wrapper.get('#dueDate-error').text()).toContain('can’t be in the past');
    expect(wrapper.get('#dueDate').attributes('min')).toBe('2030-03-11');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
