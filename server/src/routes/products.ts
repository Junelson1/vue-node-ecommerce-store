import { Router } from 'express';
import { seedProducts } from '../db/seedProducts.js';
import {
  createProduct,
  deleteProduct,
  getProduct,
  listProducts,
  slugify,
  updateProduct,
} from '../db/products.js';
import { isConnectionError } from '../db/pool.js';
import { requireAdmin } from '../middleware/auth.js';
import type { Product } from '../types.js';

/**
 * Products live in PostgreSQL (products table in db/schema.sql, seeded
 * from db/seed.sql). Prices stay in SGD cents, same as before.
 *
 * When no database is reachable (local dev without Postgres running),
 * the routes fall back to an in-memory copy of the seed list so the API
 * still works end to end — admin edits mutate that copy. A warning is
 * logged the first time that happens.
 */
let warnedAboutDb = false;

// In-memory catalogue used only when no database is reachable.
let memoryProducts: (Product & { isActive: boolean })[] | null = null;

function getMemoryProducts(): (Product & { isActive: boolean })[] {
  if (!memoryProducts) {
    memoryProducts = seedProducts.map((p) => ({ ...p, isActive: true }));
  }
  return memoryProducts;
}

/** The in-memory catalogue (admin view, including deactivated products). */
export function listMemoryProductsAdmin(): (Product & { isActive: boolean })[] {
  return getMemoryProducts();
}

function warnDbUnavailable(err: unknown) {
  if (!warnedAboutDb) {
    warnedAboutDb = true;
    console.warn('[products] database unavailable, serving seed list:', (err as Error).message);
  }
}

function validateProductInput(body: unknown): { error?: string; value?: {
  name: string;
  description: string;
  priceCents: number;
  category: string;
  stock: number;
  imageUrl: string | null;
} } {
  const b = body as Record<string, unknown>;
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  const category = typeof b.category === 'string' ? b.category.trim() : '';
  const priceCents = b.priceCents;
  const stock = b.stock;
  if (!name) return { error: 'Product name is required' };
  if (!category) return { error: 'Product category is required' };
  if (typeof priceCents !== 'number' || !Number.isInteger(priceCents) || priceCents < 0) {
    return { error: 'priceCents must be a non-negative integer (SGD cents)' };
  }
  if (typeof stock !== 'number' || !Number.isInteger(stock) || stock < 0) {
    return { error: 'stock must be a non-negative integer' };
  }
  return {
    value: {
      name,
      description: typeof b.description === 'string' ? b.description : '',
      priceCents,
      category,
      stock,
      imageUrl: typeof b.imageUrl === 'string' ? b.imageUrl : null,
    },
  };
}

function validateProductPatch(body: unknown): { error?: string; value?: {
  name?: string;
  description?: string;
  priceCents?: number;
  category?: string;
  stock?: number;
  imageUrl?: string | null;
} } {
  const b = body as Record<string, unknown>;
  const value: {
    name?: string;
    description?: string;
    priceCents?: number;
    category?: string;
    stock?: number;
    imageUrl?: string | null;
  } = {};
  if (b.name !== undefined) {
    if (typeof b.name !== 'string' || !b.name.trim()) return { error: 'Product name must not be empty' };
    value.name = b.name.trim();
  }
  if (b.description !== undefined) {
    if (typeof b.description !== 'string') return { error: 'description must be a string' };
    value.description = b.description;
  }
  if (b.priceCents !== undefined) {
    if (typeof b.priceCents !== 'number' || !Number.isInteger(b.priceCents) || b.priceCents < 0) {
      return { error: 'priceCents must be a non-negative integer (SGD cents)' };
    }
    value.priceCents = b.priceCents;
  }
  if (b.category !== undefined) {
    if (typeof b.category !== 'string' || !b.category.trim()) return { error: 'Product category must not be empty' };
    value.category = b.category.trim();
  }
  if (b.stock !== undefined) {
    if (typeof b.stock !== 'number' || !Number.isInteger(b.stock) || b.stock < 0) {
      return { error: 'stock must be a non-negative integer' };
    }
    value.stock = b.stock;
  }
  if (b.imageUrl !== undefined) {
    if (b.imageUrl !== null && typeof b.imageUrl !== 'string') return { error: 'imageUrl must be a string or null' };
    value.imageUrl = b.imageUrl as string | null;
  }
  if (Object.keys(value).length === 0) return { error: 'Nothing to update' };
  return { value };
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
      const all = getMemoryProducts().filter((p) => p.isActive);
      const products = category
        ? all.filter((p) => p.category.toLowerCase() === category.toLowerCase())
        : all;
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
      const product = getMemoryProducts().find(
        (p) => p.isActive && (p.id === req.params.id || p.slug === req.params.id),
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

// Admin only: create a product.
productsRouter.post('/', requireAdmin, async (req, res) => {
  const { error, value } = validateProductInput(req.body);
  if (error || !value) {
    res.status(400).json({ error: error ?? 'Invalid product' });
    return;
  }
  try {
    const product = await createProduct(value);
    res.status(201).json({ product });
  } catch (err) {
    if (isConnectionError(err)) {
      warnDbUnavailable(err);
      const products = getMemoryProducts();
      const slug = slugify(value.name);
      if (products.some((p) => p.slug === slug)) {
        res.status(409).json({ error: 'A product with that name already exists' });
        return;
      }
      const product: Product = {
        id: `p${Date.now()}`,
        slug,
        currency: 'SGD',
        ...value,
      };
      products.push({ ...product, isActive: true });
      res.status(201).json({ product });
      return;
    }
    if ((err as { code?: string }).code === '23505') {
      res.status(409).json({ error: 'A product with that name already exists' });
      return;
    }
    console.error('[products] create failed:', err);
    res.status(500).json({ error: 'Could not create product' });
  }
});

// Admin only: update a product (price, stock, name, category, description).
productsRouter.patch('/:id', requireAdmin, async (req, res) => {
  const id = req.params.id as string;
  const { error, value } = validateProductPatch(req.body);
  if (error || !value) {
    res.status(400).json({ error: error ?? 'Invalid product update' });
    return;
  }
  try {
    const product = await updateProduct(id, value);
    if (!product) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    res.json({ product });
  } catch (err) {
    if (isConnectionError(err)) {
      warnDbUnavailable(err);
      const products = getMemoryProducts();
      const product = products.find(
        (p) => p.isActive && (p.id === id || p.slug === id),
      );
      if (!product) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      if (value.name !== undefined) {
        product.name = value.name;
        product.slug = slugify(value.name);
      }
      if (value.description !== undefined) product.description = value.description;
      if (value.priceCents !== undefined) product.priceCents = value.priceCents;
      if (value.category !== undefined) product.category = value.category;
      if (value.stock !== undefined) product.stock = value.stock;
      if (value.imageUrl !== undefined) product.imageUrl = value.imageUrl;
      const { isActive: _isActive, ...publicProduct } = product;
      res.json({ product: publicProduct });
      return;
    }
    if ((err as { code?: string }).code === '23505') {
      res.status(409).json({ error: 'A product with that name already exists' });
      return;
    }
    console.error('[products] update failed:', err);
    res.status(500).json({ error: 'Could not update product' });
  }
});

// Admin only: deactivate a product (soft delete).
productsRouter.delete('/:id', requireAdmin, async (req, res) => {
  const id = req.params.id as string;
  try {
    const deleted = await deleteProduct(id);
    if (!deleted) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    if (isConnectionError(err)) {
      warnDbUnavailable(err);
      const product = getMemoryProducts().find(
        (p) => p.isActive && (p.id === id || p.slug === id),
      );
      if (!product) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      product.isActive = false;
      res.json({ deleted: true });
      return;
    }
    console.error('[products] delete failed:', err);
    res.status(500).json({ error: 'Could not delete product' });
  }
});
