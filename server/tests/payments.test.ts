import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { resetStripeClient } from '../src/payments/stripe.js';

const app = createApp();

afterEach(() => {
  delete process.env.STRIPE_SECRET_KEY;
  delete process.env.STRIPE_WEBHOOK_SECRET;
  resetStripeClient();
});

describe('Stripe payments (no Stripe key configured)', () => {
  let counter = 500;

  async function orderForNewUser(): Promise<{ token: string; orderId: string }> {
    counter += 1;
    const register = await request(app)
      .post('/api/auth/register')
      .send({ email: `pay${counter}@example.com`, name: 'Pay', password: 'password123' });
    expect(register.status).toBe(201);
    const token = register.body.token as string;
    const auth = { Authorization: `Bearer ${token}` };

    // p9 Orbit Mouse 4_900 cents.
    await request(app).post('/api/cart/items').set(auth).send({ productId: 'p9', quantity: 1 });
    const created = await request(app).post('/api/orders').set(auth);
    expect(created.status).toBe(201);
    expect(created.body.status).toBe('pending');
    return { token, orderId: created.body.id as string };
  }

  it('requires auth to create a PaymentIntent', async () => {
    const res = await request(app).post('/api/orders/order-1/pay');
    expect(res.status).toBe(401);
  });

  it('returns 404 for an unknown order', async () => {
    const { token } = await orderForNewUser();
    const res = await request(app)
      .post('/api/orders/does-not-exist/pay')
      .set({ Authorization: `Bearer ${token}` });
    expect(res.status).toBe(404);
  });

  it('returns 503 when Stripe is not configured', async () => {
    const { token, orderId } = await orderForNewUser();
    const res = await request(app)
      .post(`/api/orders/${orderId}/pay`)
      .set({ Authorization: `Bearer ${token}` });
    expect(res.status).toBe(503);
    expect(res.body.error).toMatch(/STRIPE_SECRET_KEY/);
  });

  it('accepts a webhook event for an unknown PaymentIntent', async () => {
    const res = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .send({
        type: 'payment_intent.succeeded',
        data: { object: { id: 'pi_unknown', object: 'payment_intent' } },
      });
    expect(res.status).toBe(200);
    expect(res.body.received).toBe(true);
  });

  it('rejects a webhook with a bad signature when a secret is set', async () => {
    process.env.STRIPE_SECRET_KEY = 'sk_test_fakekey';
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_testsecret';
    resetStripeClient();
    const res = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('stripe-signature', 't=123,v1=bad')
      .send({ type: 'payment_intent.succeeded', data: { object: { id: 'pi_x' } } });
    expect(res.status).toBe(400);
  });

  it('rejects a malformed webhook event', async () => {
    const res = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .send('not json');
    expect(res.status).toBe(400);
  });
});

describe('POST /api/orders/:orderId/checkout (no Stripe key configured)', () => {
  let counter = 700;

  async function orderForNewUser(): Promise<{ token: string; orderId: string }> {
    counter += 1;
    const register = await request(app)
      .post('/api/auth/register')
      .send({ email: `checkout${counter}@example.com`, name: 'Checkout', password: 'password123' });
    expect(register.status).toBe(201);
    const token = register.body.token as string;
    const auth = { Authorization: `Bearer ${token}` };

    await request(app).post('/api/cart/items').set(auth).send({ productId: 'p9', quantity: 1 });
    const created = await request(app).post('/api/orders').set(auth);
    expect(created.status).toBe(201);
    return { token, orderId: created.body.id as string };
  }

  it('requires auth to create a Checkout Session', async () => {
    const res = await request(app).post('/api/orders/order-1/checkout');
    expect(res.status).toBe(401);
  });

  it('returns 404 for an unknown order', async () => {
    const { token } = await orderForNewUser();
    const res = await request(app)
      .post('/api/orders/does-not-exist/checkout')
      .set({ Authorization: `Bearer ${token}` });
    expect(res.status).toBe(404);
  });

  it('returns 503 when Stripe is not configured', async () => {
    const { token, orderId } = await orderForNewUser();
    const res = await request(app)
      .post(`/api/orders/${orderId}/checkout`)
      .set({ Authorization: `Bearer ${token}` });
    expect(res.status).toBe(503);
    expect(res.body.error).toMatch(/STRIPE_SECRET_KEY/);
  });

  it('marks the order paid on checkout.session.completed, idempotently', async () => {
    const { token, orderId } = await orderForNewUser();
    const auth = { Authorization: `Bearer ${token}` };
    const event = {
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_test_completed',
          object: 'checkout.session',
          payment_intent: 'pi_checkout_1',
          metadata: { order_id: orderId },
        },
      },
    };
    const first = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .send(event);
    expect(first.status).toBe(200);
    expect(first.body.received).toBe(true);

    const paid = await request(app).get(`/api/orders/${orderId}`).set(auth);
    expect(paid.status).toBe(200);
    expect(paid.body.status).toBe('paid');

    // A retried duplicate event is a no-op, not an error.
    const second = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .send(event);
    expect(second.status).toBe(200);
    const stillPaid = await request(app).get(`/api/orders/${orderId}`).set(auth);
    expect(stillPaid.body.status).toBe('paid');
  });

  it('returns 409 for checkout on an already-paid order', async () => {
    const { token, orderId } = await orderForNewUser();
    const auth = { Authorization: `Bearer ${token}` };
    await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .send({
        type: 'checkout.session.completed',
        data: {
          object: {
            id: 'cs_test_paid',
            object: 'checkout.session',
            payment_intent: 'pi_checkout_2',
            metadata: { order_id: orderId },
          },
        },
      });
    const res = await request(app).post(`/api/orders/${orderId}/checkout`).set(auth);
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/paid/);
  });
});
