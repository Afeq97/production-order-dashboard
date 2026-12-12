import { z } from 'zod';
import { isIsoDate } from '../lib/dates.js';
import { ORDER_SORTS, ORDER_STATUSES } from './order.types.js';

export const PRODUCT_NAME_MAX_LENGTH = 100;
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

const statusSchema = z.enum(ORDER_STATUSES, {
  error: `Must be one of: ${ORDER_STATUSES.join(', ')}`,
});

const dueDateSchema = z
  .string({ error: 'Must be a date in YYYY-MM-DD format' })
  .refine(isIsoDate, { message: 'Must be a real date in YYYY-MM-DD format', abort: true });

/**
 * Body of POST /api/orders. Takes a function returning today's date
 * (`YYYY-MM-DD`, UTC) so the "not in the past" rule is testable.
 */
export function createOrderSchema(today: () => string) {
  return z.strictObject({
    productName: z
      .string({ error: 'Must be a string' })
      .trim()
      .min(1, 'Must not be empty')
      .max(PRODUCT_NAME_MAX_LENGTH, `Must be at most ${PRODUCT_NAME_MAX_LENGTH} characters`),
    quantity: z
      .number({ error: 'Must be a number' })
      .int('Must be a whole number')
      .positive('Must be greater than 0')
      .max(Number.MAX_SAFE_INTEGER, 'Is too large'),
    dueDate: dueDateSchema.refine((date) => date >= today(), 'Must not be in the past'),
  });
}

/** Body of PATCH /api/orders/:id. */
export const updateOrderStatusSchema = z.strictObject({
  status: statusSchema,
});

/** Route parameters of /api/orders/:id. */
export const orderParamsSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d{0,15}$/, 'Must be a positive integer id')
    .transform(Number),
});

/** Query string of GET /api/orders. */
export const listOrdersQuerySchema = z.object({
  status: statusSchema.optional(),
  sort: z
    .enum(ORDER_SORTS, { error: `Must be one of: ${ORDER_SORTS.join(', ')}` })
    .default('dueDate'),
  page: z.coerce.number().int('Must be a whole number').min(1, 'Must be at least 1').default(1),
  pageSize: z.coerce
    .number()
    .int('Must be a whole number')
    .min(1, 'Must be at least 1')
    .max(MAX_PAGE_SIZE, `Must be at most ${MAX_PAGE_SIZE}`)
    .default(DEFAULT_PAGE_SIZE),
});
