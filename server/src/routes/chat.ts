import { Router } from 'express';
import type { AuthRequest } from '../middleware/auth.js';
import { requireAuth } from '../middleware/auth.js';
import { createOrderForProduct, InsufficientStockError } from '../db/orders.js';
import type { Order } from '../db/orders.js';
import { getProduct } from '../db/products.js';
import { isConnectionError } from '../db/pool.js';
import { seedProducts } from '../db/seedProducts.js';
import type { Product } from '../types.js';
import { createMemoryOrderForProduct } from './orders.js';
import { createCheckoutSession } from './payments.js';
import { getStripeClient } from '../payments/stripe.js';

/**
 * Buy from chat: one call takes a buyer from picking a product to a
 * Stripe Checkout link — POST /api/chat/buy { productId, quantity }
 * creates a pending order for that product and returns the hosted
 * checkout URL, so the buyer never touches a cart or a checkout form.
 *
 * Same rules as the rest of the store: auth required, product must
 * exist and be active, quantity must fit stock, and without
 * STRIPE_SECRET_KEY (test mode) the order is created but the endpoint
 * answers 503 — the order stays pending and can be paid later.
 */

async function findProduct(id: string): Promise<Product | null> {
  try {
    return await getProduct(id);
  } catch (err) {
    if (isConnectionError(err)) {
      return seedProducts.find((p) => p.id === id || p.slug === id) ?? null;
    }
    throw err;
  }
}

function parseQuantity(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value)) return null;
  return value;
}

export const chatRouter = Router();

chatRouter.use(requireAuth);

chatRouter.post('/buy', async (req: AuthRequest, res) => {
  const { productId, quantity } = req.body as { productId?: string; quantity?: number };
  const qty = parseQuantity(quantity);
  if (!productId || qty === null || qty < 1) {
    res.status(400).json({ error: 'productId and a quantity of at least 1 are required' });
    return;
  }
  let product: Product | null;
  try {
    product = await findProduct(productId);
  } catch (err) {
    console.error('[chat] product lookup failed:', err);
    res.status(500).json({ error: 'Could not load product' });
    return;
  }
  if (!product) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }
  if (qty > product.stock) {
    res.status(409).json({ error: `Only ${product.stock} in stock` });
    return;
  }
  let order: Order | null;
  try {
    order = await createOrderForProduct(req.userId!, product.id, qty);
  } catch (err) {
    if (err instanceof InsufficientStockError) {
      res.status(409).json({ error: err.message });
      return;
    }
    if (isConnectionError(err)) {
      order = createMemoryOrderForProduct(req.userId!, product, qty);
    } else {
      console.error('[chat] create order failed:', err);
      res.status(500).json({ error: 'Could not create order' });
      return;
    }
  }
  if (!order) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }
  const stripe = getStripeClient();
  if (!stripe) {
    res.status(503).json({
      error: 'Stripe is not configured — set STRIPE_SECRET_KEY (test mode) to enable payments',
      orderId: order.id,
    });
    return;
  }
  try {
    const session = await createCheckoutSession(stripe, order);
    res.status(201).json({
      orderId: order.id,
      checkoutUrl: session.url,
      sessionId: session.id,
      amount: order.totalCents,
      currency: 'SGD',
    });
  } catch (err) {
    console.error('[chat] create Checkout Session failed:', err);
    res.status(502).json({ error: 'Could not create checkout session', orderId: order.id });
  }
});
