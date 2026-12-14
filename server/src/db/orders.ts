import { getPool, query } from './pool.js';
import type { PoolClient, QueryResultRow } from 'pg';

/** One line of an order: price and name snapshotted at checkout time. */
export interface OrderItem {
  productId: string;
  productName: string;
  unitPriceCents: number;
  quantity: number;
}

export interface Order {
  id: string;
  userId: string;
  status: 'pending' | 'paid' | 'fulfilled' | 'cancelled' | 'refunded';
  totalCents: number;
  currency: 'SGD';
  stripePaymentIntentId?: string;
  items: OrderItem[];
  createdAt: string;
}

interface OrderRow extends QueryResultRow {
  id: string;
  user_id: string;
  status: string;
  total_cents: number;
  stripe_payment_intent_id: string | null;
  created_at: Date;
}

interface OrderItemRow extends QueryResultRow {
  product_id: string;
  product_name: string;
  unit_price_cents: number;
  quantity: number;
}

interface CartLineRow extends QueryResultRow {
  productId: string;
  name: string;
  priceCents: number;
  quantity: number;
  stock: number;
}

/** Thrown when checkout is attempted with an empty cart. */
export class EmptyCartError extends Error {
  constructor() {
    super('Cart is empty');
    this.name = 'EmptyCartError';
  }
}

/** Thrown when a single-product order exceeds available stock. */
export class InsufficientStockError extends Error {
  constructor(productName: string, stock: number) {
    super(`Only ${stock} in stock for ${productName}`);
    this.name = 'InsufficientStockError';
  }
}

function rowsToOrder(orderRow: OrderRow, itemRows: OrderItemRow[]): Order {
  return {
    id: orderRow.id,
    userId: orderRow.user_id,
    status: orderRow.status as Order['status'],
    totalCents: orderRow.total_cents,
    currency: 'SGD',
    stripePaymentIntentId: orderRow.stripe_payment_intent_id ?? undefined,
    items: itemRows.map((row) => ({
      productId: row.product_id,
      productName: row.product_name,
      unitPriceCents: row.unit_price_cents,
      quantity: row.quantity,
    })),
    createdAt: orderRow.created_at.toISOString(),
  };
}

async function loadItems(orderId: string): Promise<OrderItemRow[]> {
  const { rows } = await query<OrderItemRow>(
    `SELECT product_id, product_name, unit_price_cents, quantity
     FROM order_items WHERE order_id = $1 ORDER BY product_name ASC`,
    [orderId],
  );
  return rows;
}

/**
 * Create an order from the user's cart, in one transaction: snapshot the
 * cart lines (name and price at checkout time), insert the order and its
 * items, decrement stock (failing if any line exceeds stock), then clear
 * the cart. Throws EmptyCartError when the cart is empty.
 */
export async function createOrderFromCart(userId: string): Promise<Order> {
  const client: PoolClient = await getPool().connect();
  try {
    await client.query('BEGIN');
    const { rows: cartRows } = await client.query<CartLineRow>(
      `SELECT ci.product_id AS "productId", p.name, p.price_cents AS "priceCents",
              ci.quantity, p.stock
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       WHERE ci.user_id = $1
       ORDER BY ci.created_at ASC, p.name ASC`,
      [userId],
    );
    if (cartRows.length === 0) {
      await client.query('ROLLBACK');
      throw new EmptyCartError();
    }
    const totalCents = cartRows.reduce(
      (sum, line) => sum + line.priceCents * line.quantity,
      0,
    );
    const { rows: orderRows } = await client.query<OrderRow>(
      `INSERT INTO orders (user_id, status, total_cents, currency)
       VALUES ($1, 'pending', $2, 'SGD')
       RETURNING id, user_id, status, total_cents, stripe_payment_intent_id, created_at`,
      [userId, totalCents],
    );
    const orderRow = orderRows[0];
    for (const line of cartRows) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, product_name, unit_price_cents, quantity)
         VALUES ($1, $2, $3, $4, $5)`,
        [orderRow.id, line.productId, line.name, line.priceCents, line.quantity],
      );
      const { rowCount } = await client.query(
        'UPDATE products SET stock = stock - $2 WHERE id = $1 AND stock >= $2',
        [line.productId, line.quantity],
      );
      if (!rowCount) {
        throw new Error(`Not enough stock for ${line.name}`);
      }
    }
    await client.query('DELETE FROM cart_items WHERE user_id = $1', [userId]);
    await client.query('COMMIT');
    // Items were committed with the order; read them back in a plain query.
    return rowsToOrder(orderRow, await loadItems(orderRow.id));
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // Already rolled back, committed, or the connection is gone.
    }
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Create a pending order for a single product (chat buy), in one
 * transaction: snapshot the price/name, insert the order and its item,
 * and decrement stock. Returns null when the product does not exist or
 * is inactive; throws InsufficientStockError when stock is too low.
 */
export async function createOrderForProduct(
  userId: string,
  productId: string,
  quantity: number,
): Promise<Order | null> {
  const client: PoolClient = await getPool().connect();
  try {
    await client.query('BEGIN');
    const { rows: productRows } = await client.query<{
      id: string;
      name: string;
      price_cents: number;
      stock: number;
    }>(
      `SELECT id, name, price_cents, stock FROM products
       WHERE is_active = TRUE AND (id::text = $1 OR slug = $1)`,
      [productId],
    );
    if (!productRows.length) {
      await client.query('ROLLBACK');
      return null;
    }
    const product = productRows[0];
    if (product.stock < quantity) {
      await client.query('ROLLBACK');
      throw new InsufficientStockError(product.name, product.stock);
    }
    const totalCents = product.price_cents * quantity;
    const { rows: orderRows } = await client.query<OrderRow>(
      `INSERT INTO orders (user_id, status, total_cents, currency)
       VALUES ($1, 'pending', $2, 'SGD')
       RETURNING id, user_id, status, total_cents, stripe_payment_intent_id, created_at`,
      [userId, totalCents],
    );
    const orderRow = orderRows[0];
    await client.query(
      `INSERT INTO order_items (order_id, product_id, product_name, unit_price_cents, quantity)
       VALUES ($1, $2, $3, $4, $5)`,
      [orderRow.id, product.id, product.name, product.price_cents, quantity],
    );
    const { rowCount } = await client.query(
      'UPDATE products SET stock = stock - $2 WHERE id = $1 AND stock >= $2',
      [product.id, quantity],
    );
    if (!rowCount) {
      throw new InsufficientStockError(product.name, product.stock);
    }
    await client.query('COMMIT');
    return rowsToOrder(orderRow, await loadItems(orderRow.id));
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // Already rolled back, committed, or the connection is gone.
    }
    throw err;
  } finally {
    client.release();
  }
}

/** The user's orders, newest first, each with its items. */
export async function listOrders(userId: string): Promise<Order[]> {
  const { rows } = await query<OrderRow>(
    `SELECT id, user_id, status, total_cents, stripe_payment_intent_id, created_at
     FROM orders WHERE user_id = $1 ORDER BY created_at DESC`,
    [userId],
  );
  return Promise.all(
    rows.map(async (row) => rowsToOrder(row, await loadItems(row.id))),
  );
}

/** One of the user's orders, or null when it is not theirs / does not exist. */
export async function getOrder(userId: string, orderId: string): Promise<Order | null> {
  const { rows } = await query<OrderRow>(
    `SELECT id, user_id, status, total_cents, stripe_payment_intent_id, created_at
     FROM orders WHERE id = $1 AND user_id = $2`,
    [orderId, userId],
  );
  if (!rows.length) return null;
  return rowsToOrder(rows[0], await loadItems(rows[0].id));
}

/** Every order, newest first — admin dashboard only. */
export async function listAllOrders(): Promise<Order[]> {
  const { rows } = await query<OrderRow>(
    `SELECT id, user_id, status, total_cents, stripe_payment_intent_id, created_at
     FROM orders ORDER BY created_at DESC`,
  );
  return Promise.all(
    rows.map(async (row) => rowsToOrder(row, await loadItems(row.id))),
  );
}

/* --- Stripe payment helpers (database) -------------------------------- */

/** Record the PaymentIntent id on a database order. */
export async function setOrderPaymentIntent(
  orderId: string,
  paymentIntentId: string,
): Promise<void> {
  await query(
    'UPDATE orders SET stripe_payment_intent_id = $2 WHERE id = $1',
    [orderId, paymentIntentId],
  );
}

/**
 * Mark a database order paid by its id. Idempotent: only a pending
 * order transitions to paid; an already-paid order is returned
 * unchanged. Returns null when the order does not exist.
 */
export async function markOrderPaid(orderId: string): Promise<Order | null> {
  const { rows } = await query<OrderRow>(
    `UPDATE orders SET status = 'paid'
     WHERE id = $1 AND status = 'pending'
     RETURNING id, user_id, status, total_cents, stripe_payment_intent_id, created_at`,
    [orderId],
  );
  if (rows.length) return rowsToOrder(rows[0], await loadItems(rows[0].id));
  const { rows: existing } = await query<OrderRow>(
    `SELECT id, user_id, status, total_cents, stripe_payment_intent_id, created_at
     FROM orders WHERE id = $1`,
    [orderId],
  );
  if (!existing.length) return null;
  return rowsToOrder(existing[0], await loadItems(existing[0].id));
}

/**
 * Mark a database order paid by its PaymentIntent id. Idempotent: only a
 * pending order transitions to paid; an already-paid order is returned
 * unchanged. Returns null when no order carries that intent id.
 */
export async function markOrderPaidByPaymentIntent(
  paymentIntentId: string,
): Promise<Order | null> {
  const { rows } = await query<OrderRow>(
    `UPDATE orders SET status = 'paid'
     WHERE stripe_payment_intent_id = $1 AND status = 'pending'
     RETURNING id, user_id, status, total_cents, stripe_payment_intent_id, created_at`,
    [paymentIntentId],
  );
  if (rows.length) return rowsToOrder(rows[0], await loadItems(rows[0].id));
  const { rows: existing } = await query<OrderRow>(
    `SELECT id, user_id, status, total_cents, stripe_payment_intent_id, created_at
     FROM orders WHERE stripe_payment_intent_id = $1`,
    [paymentIntentId],
  );
  if (!existing.length) return null;
  return rowsToOrder(existing[0], await loadItems(existing[0].id));
}
