import { Router } from 'express';
import { validate } from '../lib/validation.js';
import { loginSchema } from './auth.schema.js';
import type { AuthService } from './auth.service.js';

export function createAuthRouter(service: AuthService): Router {
  const router = Router();

  router.post('/login', async (req, res) => {
    const credentials = validate(loginSchema, req.body, 'Invalid login request');
    res.status(200).json(await service.login(credentials));
  });

  return router;
}
