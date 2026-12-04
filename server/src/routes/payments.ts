import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import Stripe from 'stripe';
import type { AuthRequest } from '../middleware/auth.js';
import { requireAuth } from '../middleware/auth.js';
import {
  getOrder,
  markOrderPaidByPaymentIntent,
  setOrderPaymentIntent,
} from '../db/orders.js';
import type { Order } from '../db/orders.js';
import { isConnectionError } from '../db/pool.js';
import {
  getMemoryOrder,
  markMemoryOrderPaidByIntent,
  setMemoryOrderPaymentIntent,
} from './orders.js';
import { getStripeClient, getWebhookSecret } from '../payments/stripe.js';

/**
 * Stripe test-mode payments.
 *
 * POST /api/orders/:orderId/pay creates a PaymentIntent for a pending
 * order and returns its client_secret for the frontend (Stripe.js).
 * POST /api/payments/webhook receives Stripe events and marks the order
 * paid — idempotently, so a retried or duplicate event is a no-op.
 *
 * Both need STRIPE_SECRET_KEY (test mode) to do real payments; without
 * it the pay endpoint answers 503. The webhook verifies the Stripe
 * signature when STRIPE_WEBHOOK_SECRET is set, and accepts unsigned
 * events only in local dev without a secret.
 */

/** Load an order from Postgres, falling back to the in-memory store. */
async function loadOrder(userId: string, orderId: string): Promise<Order | null> {
  try {
    return await getOrder(userId, orderId);
  } catch (err) {
    if (isConnectionError(err)) return getMemoryOrder(userId, orderId);
    throw err;
  }
}

/** Mark an order paid by PaymentIntent id, in Postgres or memory. */
async function markPaid(paymentIntentId: string): Promise<Order | null> {
  try {
    return await markOrderPaidByPaymentIntent(paymentIntentId);
  } catch (err) {
    if (isConnectionError(err)) return markMemoryOrderPaidByIntent(paymentIntentId);
    throw err;
  }
}

export const payRouter = Router();

payRouter.post('/:orderId/pay', requireAuth, async (req: AuthRequest, res) => {
  const orderId = req.params.orderId as string;
  let order: Order | null;
  try {
    order = await loadOrder(req.userId!, orderId);
  } catch (err) {
    console.error('[payments] load order failed:', err);
    res.status(500).json({ error: 'Could not load order' });
    return;
  }
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }
  if (order.status !== 'pending') {
    res.status(409).json({ error: `Order is ${order.status}, not pending` });
    return;
  }
  const stripe = getStripeClient();
  if (!stripe) {
    res.status(503).json({
      error: 'Stripe is not configured — set STRIPE_SECRET_KEY (test mode) to enable payments',
    });
    return;
  }
  try {
    const intent = await stripe.paymentIntents.create({
      amount: order.totalCents,
      currency: 'sgd',
      metadata: { order_id: order.id },
    });
    try {
      await setOrderPaymentIntent(order.id, intent.id);
    } catch (err) {
      if (isConnectionError(err)) {
        setMemoryOrderPaymentIntent(req.userId!, order.id, intent.id);
      } else {
        throw err;
      }
    }
    res.status(201).json({
      paymentIntentId: intent.id,
      clientSecret: intent.client_secret,
      amount: order.totalCents,
      currency: 'SGD',
    });
  } catch (err) {
    console.error('[payments] create PaymentIntent failed:', err);
    res.status(502).json({ error: 'Could not create payment' });
  }
});

/** Stripe webhook handler — mounted with a raw body (see app.ts). */
export async function webhookHandler(req: Request, res: Response, next: NextFunction) {
  const stripe = getStripeClient();
  const secret = getWebhookSecret();
  let event: Stripe.Event;
  try {
    if (stripe && secret) {
      const signature = req.headers['stripe-signature'];
      if (!signature) {
        res.status(400).json({ error: 'Missing Stripe signature' });
        return;
      }
      event = stripe.webhooks.constructEvent(req.body as Buffer, signature, secret);
    } else {
      // No webhook secret configured (local dev): trust the JSON body.
      const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : JSON.stringify(req.body);
      event = JSON.parse(raw) as Stripe.Event;
    }
  } catch (err) {
    console.error('[payments] webhook event invalid:', err);
    res.status(400).json({ error: 'Invalid webhook event' });
    return;
  }

  try {
    if (event.type === 'payment_intent.succeeded') {
      const intent = event.data.object as Stripe.PaymentIntent;
      const paid = await markPaid(intent.id);
      if (!paid) console.warn('[payments] webhook: no order for PaymentIntent', intent.id);
    } else if (event.type === 'payment_intent.payment_failed') {
      const intent = event.data.object as Stripe.PaymentIntent;
      console.warn('[payments] payment failed for PaymentIntent', intent.id);
    }
    res.json({ received: true });
  } catch (err) {
    next(err);
  }
}
