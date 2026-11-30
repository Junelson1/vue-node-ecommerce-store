import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';

/**
 * Cart routes — STUBBED for now.
 * TODO : persist cart items in PostgreSQL (cart_items table),
 * validate stock, and compute totals in SGD cents.
 */
export const cartRouter = Router();

cartRouter.use(requireAuth);

cartRouter.get('/', (_req, res) => {
  res.json({ items: [], totalCents: 0, currency: 'SGD', note: 'Cart persistence lands later' });
});

cartRouter.post('/items', (_req, res) => {
  res.status(501).json({ error: 'Add to cart is not implemented yet ' });
});

cartRouter.delete('/items/:productId', (_req, res) => {
  res.status(501).json({ error: 'Remove from cart is not implemented yet ' });
});
