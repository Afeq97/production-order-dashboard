import { Router } from 'express';
import { validate } from '../lib/validation.js';
import {
  createOrderSchema,
  listOrdersQuerySchema,
  orderParamsSchema,
  updateOrderStatusSchema,
} from './order.schema.js';
import type { OrderService } from './order.service.js';

/** Thin HTTP layer: validate, call the service, respond. */
export function createOrdersRouter(service: OrderService, today: () => string): Router {
  const router = Router();
  const createSchema = createOrderSchema(today);

  router.get('/', (req, res) => {
    const query = validate(listOrdersQuerySchema, req.query, 'Invalid query parameters');
    res.status(200).json(service.list(query));
  });

  router.post('/', (req, res) => {
    const input = validate(createSchema, req.body, 'Invalid order');
    res.status(201).json(service.create(input));
  });

  router.patch('/:id', (req, res) => {
    const { id } = validate(orderParamsSchema, req.params, 'Invalid order id');
    const { status } = validate(updateOrderStatusSchema, req.body, 'Invalid status update');
    res.status(200).json(service.updateStatus(id, status));
  });

  return router;
}
