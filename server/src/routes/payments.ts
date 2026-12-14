import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import Stripe from 'stripe';
import type { AuthRequest } from '../middleware/auth.js';
import { requireAuth } from '../middleware/auth.js';
import {
  getOrder,
  markOrderPaid,
  markOrderPaidByPaymentIntent,
  setOrderPaymentIntent,
} from '../db/orders.js';
import type { Order } from '../db/orders.js';
import { isConnectionError } from '../db/pool.js';
import {
  getMemoryOrder,
  markMemoryOrderPaid,
  markMemoryOrderPaidByIntent,
  setMemoryOrderPaymentIntent,
} from './orders.js';
import { getStripeClient, getWebhookSecret } from '../payments/stripe.js';

/**
 * Build a Stripe Checkout Session for a pending order (SGD, one line
 * item per order line, order id in metadata). The buyer is sent to
 * Stripe's hosted checkout page; success/cancel return to the store.
 * APP_URL is the public base URL of the deployed store; locally it
 * defaults to localhost.
 */
export async function createCheckoutSession(
  stripe: Stripe,
  order: Order,
): Promise<Stripe.Checkout.Session> {
  const baseUrl = process.env.APP_URL ?? 'http://localhost:3000';
  return stripe.checkout.sessions.create({
    mode: 'payment',
    line_items: order.items.map((item) => ({
      price_data: {
        currency: 'sgd',
        product_data: { name: item.productName },
        unit_amount: item.unitPriceCents,
      },
      quantity: item.quantity,
    })),
    metadata: { order_id: order.id },
    success_url: `${baseUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${baseUrl}/checkout/cancelled?order_id=${order.id}`,
  });
}

/** Mark an order paid by its id, in Postgres or memory. */
async function markPaidByOrderId(orderId: string): Promise<Order | null> {
  try {
    return await markOrderPaid(orderId);
  } catch (err) {
    if (isConnectionError(err)) return markMemoryOrderPaid(orderId);
    throw err;
  }
}

/**
 * Stripe test-mode payments.
 *
 * POST /api/orders/:orderId/pay creates a PaymentIntent for a pending
 * order and returns its client_secret for the frontend (Stripe.js).
 * POST /api/orders/:orderId/checkout creates a Stripe Checkout Session
 * for a pending order and returns the hosted checkout URL — the buyer
 * pays on Stripe's page, no card form needed in the store.
 * POST /api/payments/webhook receives Stripe events and marks the order
 * paid — idempotently, so a retried or duplicate event is a no-op.
 *
 * All of these need STRIPE_SECRET_KEY (test mode) to do real payments;
 * without it the pay/checkout endpoints answer 503. The webhook
 * verifies the Stripe signature when STRIPE_WEBHOOK_SECRET is set, and
 * accepts unsigned events only in local dev without a secret.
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

payRouter.post('/:orderId/checkout', requireAuth, async (req: AuthRequest, res) => {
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
    const session = await createCheckoutSession(stripe, order);
    const paymentIntentId =
      typeof session.payment_intent === 'string' ? session.payment_intent : null;
    if (paymentIntentId) {
      try {
        await setOrderPaymentIntent(order.id, paymentIntentId);
      } catch (err) {
        if (isConnectionError(err)) {
          setMemoryOrderPaymentIntent(req.userId!, order.id, paymentIntentId);
        } else {
          throw err;
        }
      }
    }
    res.status(201).json({
      checkoutUrl: session.url,
      sessionId: session.id,
      orderId: order.id,
      amount: order.totalCents,
      currency: 'SGD',
    });
  } catch (err) {
    console.error('[payments] create Checkout Session failed:', err);
    res.status(502).json({ error: 'Could not create checkout session' });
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
    } else if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      const orderId = session.metadata?.order_id;
      const paymentIntentId =
        typeof session.payment_intent === 'string' ? session.payment_intent : null;
      let paid: Order | null = null;
      if (orderId) {
        paid = await markPaidByOrderId(orderId);
        if (paid && paymentIntentId) {
          // Record the intent id too, so a later payment_intent event
          // for the same payment still finds this order.
          try {
            await setOrderPaymentIntent(paid.id, paymentIntentId);
          } catch (err) {
            if (isConnectionError(err)) {
              setMemoryOrderPaymentIntent(paid.userId, paid.id, paymentIntentId);
            } else {
              throw err;
            }
          }
        }
      } else if (paymentIntentId) {
        paid = await markPaid(paymentIntentId);
      }
      if (!paid) {
        console.warn('[payments] webhook: no order for Checkout Session', session.id);
      }
    }
    res.json({ received: true });
  } catch (err) {
    next(err);
  }
}
