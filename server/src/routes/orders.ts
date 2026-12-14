import { Router } from 'express';
import type { AuthRequest } from '../middleware/auth.js';
import { requireAuth } from '../middleware/auth.js';
import {
  EmptyCartError,
  createOrderFromCart,
  getOrder,
  listOrders,
} from '../db/orders.js';
import type { Order } from '../db/orders.js';
import { isConnectionError } from '../db/pool.js';
import { clearMemoryCart, getMemoryCart } from './cart.js';
import type { Product } from '../types.js';

/**
 * Orders live in PostgreSQL (orders + order_items tables in db/schema.sql).
 * Checkout creates one order from the cart in a transaction, snapshots
 * prices/names, decrements stock and clears the cart.
 *
 * When no database is reachable (local dev without Postgres running),
 * the routes fall back to a process-local store so checkout still works
 * end to end. A warning is logged the first time that happens.
 */
const memoryOrders = new Map<string, Order[]>();
let memoryNextId = 1;
let warnedAboutDb = false;

function warnDbUnavailable(err: unknown) {
  if (!warnedAboutDb) {
    warnedAboutDb = true;
    console.warn('[orders] database unavailable, using in-memory orders:', (err as Error).message);
  }
}

/* --- Stripe payment helpers (in-memory fallback) ---------------------- */

/** One of the user's in-memory orders, or null. */
export function getMemoryOrder(userId: string, orderId: string): Order | null {
  return (memoryOrders.get(userId) ?? []).find((o) => o.id === orderId) ?? null;
}

/** Record the PaymentIntent id on an in-memory order. */
export function setMemoryOrderPaymentIntent(
  userId: string,
  orderId: string,
  paymentIntentId: string,
): void {
  const order = getMemoryOrder(userId, orderId);
  if (order) order.stripePaymentIntentId = paymentIntentId;
}

/** Every in-memory order, newest first — admin dashboard fallback when no database. */
export function listAllMemoryOrders(): Order[] {
  return [...memoryOrders.values()].flat();
}

/**
 * Mark an in-memory order paid by its PaymentIntent id. Idempotent:
 * an already-paid order is returned unchanged. Returns null when no
 * order carries that intent id.
 */
export function markMemoryOrderPaidByIntent(paymentIntentId: string): Order | null {
  for (const orders of memoryOrders.values()) {
    const order = orders.find((o) => o.stripePaymentIntentId === paymentIntentId);
    if (order) {
      if (order.status === 'pending') order.status = 'paid';
      return order;
    }
  }
  return null;
}

/** Create an in-memory order for a single product (chat buy fallback). */
export function createMemoryOrderForProduct(
  userId: string,
  product: Product,
  quantity: number,
): Order {
  const order: Order = {
    id: `order-${memoryNextId++}`,
    userId,
    status: 'pending',
    totalCents: product.priceCents * quantity,
    currency: 'SGD',
    items: [
      {
        productId: product.id,
        productName: product.name,
        unitPriceCents: product.priceCents,
        quantity,
      },
    ],
    createdAt: new Date().toISOString(),
  };
  const orders = memoryOrders.get(userId) ?? [];
  orders.unshift(order);
  memoryOrders.set(userId, orders);
  return order;
}

/**
 * Mark an in-memory order paid by its id. Idempotent: an already-paid
 * order is returned unchanged. Returns null when it does not exist.
 */
export function markMemoryOrderPaid(orderId: string): Order | null {
  for (const orders of memoryOrders.values()) {
    const order = orders.find((o) => o.id === orderId);
    if (order) {
      if (order.status === 'pending') order.status = 'paid';
      return order;
    }
  }
  return null;
}

function createMemoryOrder(userId: string): Order {
  const cart = getMemoryCart(userId);
  if (cart.items.length === 0) throw new EmptyCartError();
  const order: Order = {
    id: `order-${memoryNextId++}`,
    userId,
    status: 'pending',
    totalCents: cart.totalCents,
    currency: 'SGD',
    items: cart.items.map((line) => ({
      productId: line.productId,
      productName: line.name,
      unitPriceCents: line.priceCents,
      quantity: line.quantity,
    })),
    createdAt: new Date().toISOString(),
  };
  const orders = memoryOrders.get(userId) ?? [];
  orders.unshift(order);
  memoryOrders.set(userId, orders);
  clearMemoryCart(userId);
  return order;
}

export const ordersRouter = Router();

ordersRouter.use(requireAuth);

ordersRouter.post('/', async (req: AuthRequest, res) => {
  try {
    res.status(201).json(await createOrderFromCart(req.userId!));
  } catch (err) {
    if (err instanceof EmptyCartError) {
      res.status(400).json({ error: 'Cart is empty' });
      return;
    }
    if (isConnectionError(err)) {
      warnDbUnavailable(err);
      try {
        res.status(201).json(createMemoryOrder(req.userId!));
      } catch (fallbackErr) {
        if (fallbackErr instanceof EmptyCartError) {
          res.status(400).json({ error: 'Cart is empty' });
          return;
        }
        throw fallbackErr;
      }
      return;
    }
    console.error('[orders] checkout failed:', err);
    res.status(500).json({ error: 'Could not create order' });
  }
});

ordersRouter.get('/', async (req: AuthRequest, res) => {
  try {
    res.json({ orders: await listOrders(req.userId!) });
  } catch (err) {
    if (isConnectionError(err)) {
      warnDbUnavailable(err);
      res.json({ orders: memoryOrders.get(req.userId!) ?? [] });
      return;
    }
    console.error('[orders] list failed:', err);
    res.status(500).json({ error: 'Could not load orders' });
  }
});

ordersRouter.get('/:orderId', async (req: AuthRequest, res) => {
  const orderId = req.params.orderId as string;
  try {
    const order = await getOrder(req.userId!, orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    res.json(order);
  } catch (err) {
    if (isConnectionError(err)) {
      warnDbUnavailable(err);
      const order = (memoryOrders.get(req.userId!) ?? []).find((o) => o.id === orderId);
      if (!order) {
        res.status(404).json({ error: 'Order not found' });
        return;
      }
      res.json(order);
      return;
    }
    console.error('[orders] get failed:', err);
    res.status(500).json({ error: 'Could not load order' });
  }
});
