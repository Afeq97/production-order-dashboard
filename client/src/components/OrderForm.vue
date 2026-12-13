<script setup lang="ts">
import { computed, nextTick, reactive, ref, useTemplateRef } from 'vue';
import { ApiError } from '../api/ordersApi';
import {
  ORDER_FIELDS,
  todayUtcIsoDate,
  toNewOrder,
  validateOrderForm,
  type OrderField,
  type OrderFormErrors,
  type OrderFormValues,
} from '../domain/orderValidation';
import { useOrdersStore } from '../stores/orders';
import AppIcon from './AppIcon.vue';

const store = useOrdersStore();

/**
 * Small screens only: the form starts collapsed behind its "New order" button,
 * so the list comes first. On wider screens CSS ignores this and the form is
 * always open.
 */
const expanded = ref(false);
const section = useTemplateRef<HTMLElement>('section');

const emptyForm = (): OrderFormValues => ({ productName: '', quantity: '', dueDate: '' });

const values = reactive<OrderFormValues>(emptyForm());
/** Fields the user has typed in. Tabbing past an empty field doesn't count. */
const edited = reactive(new Set<OrderField>());
/** Edited fields the user has since left: their errors show from then on. */
const touched = reactive(new Set<OrderField>());
const submitted = ref(false);
/** Problems the server reported for the last submit, cleared as fields change. */
const serverErrors = ref<OrderFormErrors>({});
const formError = ref<string | null>(null);

const inputs: Record<OrderField, Readonly<{ value: HTMLInputElement | null }>> = {
  productName: useTemplateRef<HTMLInputElement>('productNameInput'),
  quantity: useTemplateRef<HTMLInputElement>('quantityInput'),
  dueDate: useTemplateRef<HTMLInputElement>('dueDateInput'),
};

// "Today" is read fresh each time rather than cached, so a page left open past
// midnight UTC still agrees with the server.
const clientErrors = computed(() => validateOrderForm(values, todayUtcIsoDate()));

function errorFor(field: OrderField): string | undefined {
  if (serverErrors.value[field]) return serverErrors.value[field];
  if (!submitted.value && !touched.has(field)) return undefined;
  return clientErrors.value[field];
}

const visibleErrors = computed<OrderFormErrors>(() =>
  Object.fromEntries(ORDER_FIELDS.map((f) => [f, errorFor(f)])),
);

function describedBy(field: OrderField, hint?: string): string | undefined {
  const ids = [hint, visibleErrors.value[field] ? `${field}-error` : undefined].filter(Boolean);
  return ids.length > 0 ? ids.join(' ') : undefined;
}

function onInput(field: OrderField): void {
  edited.add(field);
  if (serverErrors.value[field]) {
    const rest = { ...serverErrors.value };
    delete rest[field];
    serverErrors.value = rest;
  }
}

function onBlur(field: OrderField): void {
  if (edited.has(field)) touched.add(field);
}

function focusFirstInvalid(errors: OrderFormErrors): void {
  const field = ORDER_FIELDS.find((f) => errors[f]);
  if (field) inputs[field].value?.focus();
}

function reset(): void {
  Object.assign(values, emptyForm());
  edited.clear();
  touched.clear();
  submitted.value = false;
  serverErrors.value = {};
}

/** Used by the header's "New order" button: opens the form, scrolls to it, ready to type. */
async function focus(): Promise<void> {
  expanded.value = true;
  await nextTick();
  section.value?.scrollIntoView?.({ block: 'start' });
  inputs.productName.value?.focus({ preventScroll: true });
}

async function toggle(): Promise<void> {
  expanded.value = !expanded.value;
  if (expanded.value) {
    await nextTick();
    inputs.productName.value?.focus();
  }
}

defineExpose({ focus });

async function submit(): Promise<void> {
  if (store.isCreating) return;
  submitted.value = true;
  formError.value = null;
  serverErrors.value = {};

  const errors = validateOrderForm(values, todayUtcIsoDate());
  if (Object.keys(errors).length > 0) {
    focusFirstInvalid(errors);
    return;
  }

  try {
    await store.createOrder(toNewOrder(values));
    reset();
    await nextTick();
    inputs.productName.value?.focus();
  } catch (error) {
    const issues = error instanceof ApiError ? error.fieldIssues : [];
    const known = issues.filter((i): i is { field: OrderField; message: string } =>
      ORDER_FIELDS.includes(i.field as OrderField),
    );
    if (known.length > 0) {
      serverErrors.value = Object.fromEntries(known.map((i) => [i.field, i.message]));
      await nextTick();
      focusFirstInvalid(serverErrors.value);
    } else {
      formError.value =
        error instanceof ApiError ? error.message : 'Could not create the order. Please try again.';
    }
  }
}
</script>

<template>
  <section
    ref="section"
    class="card order-form"
    :class="{ 'is-expanded': expanded }"
    aria-labelledby="new-order-heading"
  >
    <h2 id="new-order-heading">
      <!-- Wide screens show the plain title; small screens show the toggle. -->
      <span class="order-form__title">New order</span>
      <button
        type="button"
        class="order-form__toggle"
        aria-controls="new-order-body"
        :aria-expanded="expanded"
        @click="toggle"
      >
        <AppIcon :name="expanded ? 'close' : 'plus'" />
        New order
      </button>
    </h2>

    <div id="new-order-body" class="order-form__body">
      <p class="order-form__intro">All fields are required.</p>

      <form novalidate @submit.prevent="submit">
        <div class="field">
          <label for="productName">Product Name</label>
          <input
            id="productName"
            ref="productNameInput"
            v-model="values.productName"
            type="text"
            name="productName"
            autocomplete="off"
            required
            :aria-invalid="visibleErrors.productName ? 'true' : undefined"
            :aria-describedby="describedBy('productName')"
            @input="onInput('productName')"
            @blur="onBlur('productName')"
          />
          <p v-if="visibleErrors.productName" id="productName-error" class="field__error">
            {{ visibleErrors.productName }}
          </p>
        </div>

        <div class="field">
          <label for="quantity">Quantity</label>
          <input
            id="quantity"
            ref="quantityInput"
            v-model.number="values.quantity"
            type="number"
            name="quantity"
            inputmode="numeric"
            min="1"
            step="1"
            required
            :aria-invalid="visibleErrors.quantity ? 'true' : undefined"
            :aria-describedby="describedBy('quantity')"
            @input="onInput('quantity')"
            @blur="onBlur('quantity')"
          />
          <p v-if="visibleErrors.quantity" id="quantity-error" class="field__error">
            {{ visibleErrors.quantity }}
          </p>
        </div>

        <div class="field">
          <label for="dueDate">Due Date</label>
          <input
            id="dueDate"
            ref="dueDateInput"
            v-model="values.dueDate"
            type="date"
            name="dueDate"
            :min="todayUtcIsoDate()"
            required
            :aria-invalid="visibleErrors.dueDate ? 'true' : undefined"
            :aria-describedby="describedBy('dueDate', 'dueDate-hint')"
            @input="onInput('dueDate')"
            @blur="onBlur('dueDate')"
          />
          <p id="dueDate-hint" class="field__hint">Today or later.</p>
          <p v-if="visibleErrors.dueDate" id="dueDate-error" class="field__error">
            {{ visibleErrors.dueDate }}
          </p>
        </div>

        <p v-if="formError" class="notice notice--error order-form__error" role="alert">
          {{ formError }}
        </p>

        <button
          type="submit"
          class="button"
          :aria-disabled="store.isCreating"
          :aria-label="store.isCreating ? 'Creating order' : undefined"
        >
          {{ store.isCreating ? 'Creating…' : 'Create order' }}
        </button>
      </form>
    </div>
  </section>
</template>

<style scoped>
.order-form {
  /* Lets the fields sit in a row when the card is wide, whatever the screen. */
  container-type: inline-size;
}

.order-form h2 {
  margin-bottom: 0.25rem;
}

.order-form__intro {
  margin: 0 0 1rem;
  color: var(--color-muted);
  font-size: 0.875rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  margin-bottom: 1rem;
}

label {
  font-weight: 600;
}

input {
  width: 100%;
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-small);
  font: inherit;
  color: inherit;
  background: var(--color-surface);
}

input[aria-invalid='true'] {
  border-color: var(--color-danger);
  box-shadow: 0 0 0 1px var(--color-danger);
}

.field__hint,
.field__error {
  margin: 0;
  font-size: 0.875rem;
}

.field__hint {
  color: var(--color-muted);
}

.field__error {
  color: var(--color-danger);
  font-weight: 500;
}

.field__error::before {
  content: '⚠ ';
  content: '⚠ ' / '';
}

.order-form .button {
  width: 100%;
}

.order-form__toggle {
  display: none;
}

/* Small screens: collapsed behind a full-width toggle until tapped. */
@media (max-width: 640px) {
  .order-form h2 {
    margin: 0;
  }

  .order-form__title {
    display: none;
  }

  .order-form__toggle {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
    min-height: 2.75rem;
    padding: 0;
    border: none;
    font: inherit;
    font-weight: 700;
    color: var(--color-primary);
    background: none;
    cursor: pointer;
  }

  .order-form:not(.is-expanded) .order-form__body {
    display: none;
  }

  .order-form__body {
    margin-top: 0.75rem;
  }

  .order-form .button,
  input {
    min-height: 2.75rem;
  }
}

/* Wide card: name, quantity, due date and the button on one line. */
@container (min-width: 700px) {
  form {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr) auto;
    align-items: start;
    gap: 0 1rem;
  }

  .field {
    margin-bottom: 0;
  }

  .order-form__error {
    grid-column: 1 / -1;
    grid-row: 2;
    margin: 1rem 0 0;
  }

  /* Line the button up with the inputs, below the labels. */
  .order-form .button {
    width: auto;
    min-height: 2.625rem;
    margin-top: calc(1.5em + 0.375rem);
  }
}
</style>
