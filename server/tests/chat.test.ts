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

describe('POST /api/chat/buy (no Stripe key configured)', () => {
  let counter = 900;

  async function tokenForNewUser(): Promise<string> {
    counter += 1;
    const register = await request(app)
      .post('/api/auth/register')
      .send({ email: `chat${counter}@example.com`, name: 'Chat', password: 'password123' });
    expect(register.status).toBe(201);
    return register.body.token as string;
  }

  it('requires auth to buy from chat', async () => {
    const res = await request(app)
      .post('/api/chat/buy')
      .send({ productId: 'p9', quantity: 1 });
    expect(res.status).toBe(401);
  });

  it('returns 400 for bad quantity', async () => {
    const token = await tokenForNewUser();
    const auth = { Authorization: `Bearer ${token}` };
    for (const quantity of [0, 1.5, 'two', undefined]) {
      const res = await request(app)
        .post('/api/chat/buy')
        .set(auth)
        .send({ productId: 'p9', quantity });
      expect(res.status).toBe(400);
    }
  });

  it('returns 400 when productId is missing', async () => {
    const token = await tokenForNewUser();
    const res = await request(app)
      .post('/api/chat/buy')
      .set({ Authorization: `Bearer ${token}` })
      .send({ quantity: 1 });
    expect(res.status).toBe(400);
  });

  it('returns 404 for an unknown product', async () => {
    const token = await tokenForNewUser();
    const res = await request(app)
      .post('/api/chat/buy')
      .set({ Authorization: `Bearer ${token}` })
      .send({ productId: 'does-not-exist', quantity: 1 });
    expect(res.status).toBe(404);
  });

  it('returns 409 when the quantity exceeds stock', async () => {
    const token = await tokenForNewUser();
    // p9 Orbit Mouse has 100 in stock.
    const res = await request(app)
      .post('/api/chat/buy')
      .set({ Authorization: `Bearer ${token}` })
      .send({ productId: 'p9', quantity: 101 });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/Only 100 in stock/);
  });

  it('creates a pending order and answers 503 without a Stripe key', async () => {
    const token = await tokenForNewUser();
    const auth = { Authorization: `Bearer ${token}` };
    const res = await request(app)
      .post('/api/chat/buy')
      .set(auth)
      .send({ productId: 'p9', quantity: 2 });
    expect(res.status).toBe(503);
    expect(res.body.error).toMatch(/STRIPE_SECRET_KEY/);
    expect(res.body.orderId).toBeTruthy();

    // The order was still created, pending, with the right total.
    const order = await request(app).get(`/api/orders/${res.body.orderId}`).set(auth);
    expect(order.status).toBe(200);
    expect(order.body.status).toBe('pending');
    expect(order.body.totalCents).toBe(9800);
    expect(order.body.items).toHaveLength(1);
    expect(order.body.items[0].productId).toBe('p9');
    expect(order.body.items[0].quantity).toBe(2);
  });
});
