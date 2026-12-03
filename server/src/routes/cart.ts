import { Router } from 'express';
import type { AuthRequest } from '../middleware/auth.js';
import { requireAuth } from '../middleware/auth.js';
import { addToCart, clearCart, getCart, removeFromCart, updateQuantity } from '../db/cart.js';
import type { Cart } from '../db/cart.js';
import { getProduct } from '../db/products.js';
import { isConnectionError } from '../db/pool.js';
import { seedProducts } from '../db/seedProducts.js';
import type { Product } from '../types.js';

/**
 * Cart lives in PostgreSQL (cart_items table in db/schema.sql).
 * Totals are computed in SGD cents from products.price_cents.
 *
 * When no database is reachable (local dev without Postgres running),
 * the routes fall back to a process-local per-user cart backed by the
 * seed product list, so the API still works end to end. A warning is
 * logged the first time that happens.
 */
const memoryCarts = new Map<string, Map<string, number>>();
let warnedAboutDb = false;

function warnDbUnavailable(err: unknown) {
  if (!warnedAboutDb) {
    warnedAboutDb = true;
    console.warn('[cart] database unavailable, using in-memory cart:', (err as Error).message);
  }
}

/** Product lookup: database first, seed list when the database is down. */
async function findProduct(id: string): Promise<Product | null> {
  try {
    return await getProduct(id);
  } catch (err) {
    if (isConnectionError(err)) {
      warnDbUnavailable(err);
      return seedProducts.find((p) => p.id === id || p.slug === id) ?? null;
    }
    throw err;
  }
}

function memoryCart(userId: string): Cart {
  const lines = memoryCarts.get(userId);
  const items = [...(lines?.entries() ?? [])]
    .map(([productId, quantity]) => {
      const product = seedProducts.find((p) => p.id === productId);
      if (!product) return null;
      return {
        productId,
        name: product.name,
        priceCents: product.priceCents,
        imageUrl: product.imageUrl,
        quantity,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
  return {
    items,
    totalCents: items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0),
    currency: 'SGD',
  };
}

function memoryAdd(userId: string, productId: string, quantity: number): Cart {
  let cart = memoryCarts.get(userId);
  if (!cart) {
    cart = new Map();
    memoryCarts.set(userId, cart);
  }
  cart.set(productId, (cart.get(productId) ?? 0) + quantity);
  return memoryCart(userId);
}

function memoryUpdate(userId: string, productId: string, quantity: number): Cart | null {
  const cart = memoryCarts.get(userId);
  if (!cart?.has(productId)) return null;
  if (quantity <= 0) {
    cart.delete(productId);
  } else {
    cart.set(productId, quantity);
  }
  return memoryCart(userId);
}

function memoryRemove(userId: string, productId: string): boolean {
  return memoryCarts.get(userId)?.delete(productId) ?? false;
}

/** Read the in-memory cart (used by the orders fallback when no DB is up). */
export function getMemoryCart(userId: string): Cart {
  return memoryCart(userId);
}

/** Empty the in-memory cart (used after an in-memory checkout). */
export function clearMemoryCart(userId: string): void {
  memoryCarts.delete(userId);
}

function parseQuantity(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value)) return null;
  return value;
}

export const cartRouter = Router();

cartRouter.use(requireAuth);

cartRouter.get('/', async (req: AuthRequest, res) => {
  try {
    res.json(await getCart(req.userId!));
  } catch (err) {
    if (isConnectionError(err)) {
      warnDbUnavailable(err);
      res.json(memoryCart(req.userId!));
      return;
    }
    console.error('[cart] get failed:', err);
    res.status(500).json({ error: 'Could not load cart' });
  }
});

cartRouter.post('/items', async (req: AuthRequest, res) => {
  const { productId, quantity } = req.body as { productId?: string; quantity?: number };
  const qty = parseQuantity(quantity);
  if (!productId || qty === null || qty < 1) {
    res.status(400).json({ error: 'productId and a quantity of at least 1 are required' });
    return;
  }
  try {
    const product = await findProduct(productId);
    if (!product) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    if (qty > product.stock) {
      res.status(400).json({ error: `Only ${product.stock} in stock` });
      return;
    }
    res.status(201).json(await addToCart(req.userId!, product.id, qty));
  } catch (err) {
    if (isConnectionError(err)) {
      warnDbUnavailable(err);
      const product = seedProducts.find((p) => p.id === productId || p.slug === productId);
      if (!product) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      if (qty > product.stock) {
        res.status(400).json({ error: `Only ${product.stock} in stock` });
        return;
      }
      res.status(201).json(memoryAdd(req.userId!, product.id, qty));
      return;
    }
    console.error('[cart] add failed:', err);
    res.status(500).json({ error: 'Could not add to cart' });
  }
});

cartRouter.patch('/items/:productId', async (req: AuthRequest, res) => {
  const productId = req.params.productId as string;
  const qty = parseQuantity(req.body?.quantity);
  if (qty === null || qty < 0) {
    res.status(400).json({ error: 'quantity must be an integer of 0 or more' });
    return;
  }
  try {
    const product = await findProduct(productId);
    if (!product) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    if (qty > product.stock) {
      res.status(400).json({ error: `Only ${product.stock} in stock` });
      return;
    }
    const cart = await updateQuantity(req.userId!, product.id, qty);
    if (!cart) {
      res.status(404).json({ error: 'Product is not in the cart' });
      return;
    }
    res.json(cart);
  } catch (err) {
    if (isConnectionError(err)) {
      warnDbUnavailable(err);
      const product = seedProducts.find(
        (p) => p.id === productId || p.slug === productId,
      );
      if (!product) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      if (qty > product.stock) {
        res.status(400).json({ error: `Only ${product.stock} in stock` });
        return;
      }
      const cart = memoryUpdate(req.userId!, product.id, qty);
      if (!cart) {
        res.status(404).json({ error: 'Product is not in the cart' });
        return;
      }
      res.json(cart);
      return;
    }
    console.error('[cart] update failed:', err);
    res.status(500).json({ error: 'Could not update cart' });
  }
});

cartRouter.delete('/items/:productId', async (req: AuthRequest, res) => {
  const productId = req.params.productId as string;
  try {
    const removed = await removeFromCart(req.userId!, productId);
    if (!removed) {
      res.status(404).json({ error: 'Product is not in the cart' });
      return;
    }
    res.json(await getCart(req.userId!));
  } catch (err) {
    if (isConnectionError(err)) {
      warnDbUnavailable(err);
      const removed = memoryRemove(req.userId!, productId);
      if (!removed) {
        res.status(404).json({ error: 'Product is not in the cart' });
        return;
      }
      res.json(memoryCart(req.userId!));
      return;
    }
    console.error('[cart] remove failed:', err);
    res.status(500).json({ error: 'Could not remove from cart' });
  }
});

cartRouter.delete('/', async (req: AuthRequest, res) => {
  try {
    await clearCart(req.userId!);
    res.json(await getCart(req.userId!));
  } catch (err) {
    if (isConnectionError(err)) {
      warnDbUnavailable(err);
      memoryCarts.delete(req.userId!);
      res.json(memoryCart(req.userId!));
      return;
    }
    console.error('[cart] clear failed:', err);
    res.status(500).json({ error: 'Could not clear cart' });
  }
});
