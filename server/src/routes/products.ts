import { Router } from 'express';
import { seedProducts } from '../db/seedProducts.js';
import { getProduct, listProducts } from '../db/products.js';
import { isConnectionError } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';

/**
 * Products live in PostgreSQL (products table in db/schema.sql, seeded
 * from db/seed.sql). Prices stay in SGD cents, same as before.
 *
 * When no database is reachable (local dev without Postgres running),
 * the routes fall back to the seed list so the API still works end to
 * end. A warning is logged the first time that happens.
 */
let warnedAboutDb = false;

function warnDbUnavailable(err: unknown) {
  if (!warnedAboutDb) {
    warnedAboutDb = true;
    console.warn('[products] database unavailable, serving seed list:', (err as Error).message);
  }
}

export const productsRouter = Router();

productsRouter.get('/', async (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  try {
    const products = await listProducts(category);
    res.json({ products });
  } catch (err) {
    if (isConnectionError(err)) {
      warnDbUnavailable(err);
      const products = category
        ? seedProducts.filter((p) => p.category.toLowerCase() === category.toLowerCase())
        : seedProducts;
      res.json({ products });
      return;
    }
    console.error('[products] list failed:', err);
    res.status(500).json({ error: 'Could not list products' });
  }
});

productsRouter.get('/:id', async (req, res) => {
  try {
    const product = await getProduct(req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    res.json({ product });
  } catch (err) {
    if (isConnectionError(err)) {
      warnDbUnavailable(err);
      const product = seedProducts.find(
        (p) => p.id === req.params.id || p.slug === req.params.id,
      );
      if (!product) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      res.json({ product });
      return;
    }
    console.error('[products] get failed:', err);
    res.status(500).json({ error: 'Could not load product' });
  }
});

// Placeholder create — full admin CRUD lands later.
productsRouter.post('/', requireAuth, (req, res) => {
  res.status(501).json({ error: 'Product creation is not implemented yet ' });
});
