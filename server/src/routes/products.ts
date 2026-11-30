import { Router } from 'express';
import { seedProducts } from '../db/seedProducts.js';
import { requireAuth } from '../middleware/auth.js';

/**
 * TODO : serve from PostgreSQL (products table) instead of the
 * in-memory seed list. The route shapes and response fields stay the same.
 */
export const productsRouter = Router();

productsRouter.get('/', (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  const products = category
    ? seedProducts.filter((p) => p.category.toLowerCase() === category.toLowerCase())
    : seedProducts;
  res.json({ products });
});

productsRouter.get('/:id', (req, res) => {
  const product = seedProducts.find((p) => p.id === req.params.id || p.slug === req.params.id);
  if (!product) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }
  res.json({ product });
});

// Placeholder create — full admin CRUD lands later.
productsRouter.post('/', requireAuth, (req, res) => {
  res.status(501).json({ error: 'Product creation is not implemented yet ' });
});
