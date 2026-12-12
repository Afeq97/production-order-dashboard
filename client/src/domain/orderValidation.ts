// Mirrors server/src/orders/order.schema.ts so users see problems before submitting.
// The server stays the authority: its 400 responses are shown on the same fields.
import type { NewOrder } from './order';

export const PRODUCT_NAME_MAX_LENGTH = 100;

export interface OrderFormValues {
  productName: string;
  /** `''` while the number input is empty or not a number. */
  quantity: number | '';
  /** `YYYY-MM-DD` from the date input, or `''`. */
  dueDate: string;
}

export type OrderField = keyof OrderFormValues;
export type OrderFormErrors = Partial<Record<OrderField, string>>;

export const ORDER_FIELDS: readonly OrderField[] = ['productName', 'quantity', 'dueDate'];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Today's date as `YYYY-MM-DD`, in UTC. Due dates are compared as plain dates
 * in UTC, the same as the server (see README, Assumptions), so the form and the
 * API agree on what "in the past" means wherever the user is.
 */
export function todayUtcIsoDate(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

function isRealDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** Returns a message for each invalid field; an empty object means the form is valid. */
export function validateOrderForm(values: OrderFormValues, today: string): OrderFormErrors {
  const errors: OrderFormErrors = {};

  const name = values.productName.trim();
  if (name === '') errors.productName = 'Enter a product name.';
  else if (name.length > PRODUCT_NAME_MAX_LENGTH) {
    errors.productName = `Product name must be ${PRODUCT_NAME_MAX_LENGTH} characters or fewer.`;
  }

  if (values.quantity === '') errors.quantity = 'Enter a quantity.';
  else if (!Number.isInteger(values.quantity)) errors.quantity = 'Quantity must be a whole number.';
  else if (values.quantity <= 0) errors.quantity = 'Quantity must be at least 1.';

  if (values.dueDate === '') errors.dueDate = 'Choose a due date.';
  else if (!isRealDate(values.dueDate)) errors.dueDate = 'Enter a real date.';
  else if (values.dueDate < today) errors.dueDate = 'Due date can’t be in the past.';

  return errors;
}

/** The request body for a form that has passed validation. */
export function toNewOrder(values: OrderFormValues): NewOrder {
  return {
    productName: values.productName.trim(),
    quantity: Number(values.quantity),
    dueDate: values.dueDate,
  };
}
