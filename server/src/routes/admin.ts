import { Router } from 'express';
import { listProductsAdmin } from '../db/products.js';
import { listAllOrders } from '../db/orders.js';
import { isConnectionError } from '../db/pool.js';
import { requireAdmin } from '../middleware/auth.js';
import { listAllMemoryOrders } from './orders.js';
import { listMemoryProductsAdmin } from './products.js';

/**
 * Admin-only reads: the full catalogue (including deactivated products)
 * and every order in the store. Writes live on the products router.
 * When no database is reachable, the orders list falls back to the
 * in-memory orders created in this process.
 */
export const adminRouter = Router();

adminRouter.use(requireAdmin);

adminRouter.get('/products', async (_req, res) => {
  try {
    const products = await listProductsAdmin();
    res.json({ products });
  } catch (err) {
    if (isConnectionError(err)) {
      res.json({ products: listMemoryProductsAdmin() });
      return;
    }
    console.error('[admin] list products failed:', err);
    res.status(500).json({ error: 'Could not list products' });
  }
});

adminRouter.get('/orders', async (_req, res) => {
  try {
    const orders = await listAllOrders();
    res.json({ orders });
  } catch (err) {
    if (isConnectionError(err)) {
      res.json({ orders: listAllMemoryOrders() });
      return;
    }
    console.error('[admin] list orders failed:', err);
    res.status(500).json({ error: 'Could not list orders' });
  }
});
