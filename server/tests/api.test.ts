import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const app = createApp();

describe('GET /api/health', () => {
  it('returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});

describe('GET /api/products', () => {
  it('lists the seed products', async () => {
    const res = await request(app).get('/api/products');
    expect(res.status).toBe(200);
    expect(res.body.products.length).toBe(10);
    expect(res.body.products[0].currency).toBe('SGD');
  });

  it('filters by category', async () => {
    const res = await request(app).get('/api/products?category=Audio');
    expect(res.status).toBe(200);
    expect(res.body.products.length).toBe(2);
    expect(res.body.products.every((p: { category: string }) => p.category === 'Audio')).toBe(true);
  });

  it('returns 404 for an unknown product', async () => {
    const res = await request(app).get('/api/products/does-not-exist');
    expect(res.status).toBe(404);
  });
});

describe('POST /api/auth/register + /login', () => {
  it('registers then logs in and returns a JWT', async () => {
    const register = await request(app)
      .post('/api/auth/register')
      .send({ email: 'test@example.com', name: 'Test', password: 'password123' });
    expect(register.status).toBe(201);
    expect(register.body.token).toBeTruthy();

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test@example.com', password: 'password123' });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeTruthy();
  });

  it('rejects a short password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'short@example.com', password: '123' });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/cart', () => {
  it('requires auth', async () => {
    const res = await request(app).get('/api/cart');
    expect(res.status).toBe(401);
  });
});

describe('Cart endpoints (no database — in-memory fallback)', () => {
  let counter = 0;

  async function tokenForNewUser(): Promise<string> {
    counter += 1;
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: `cart${counter}@example.com`, name: 'Cart', password: 'password123' });
    expect(res.status).toBe(201);
    return res.body.token as string;
  }

  it('starts empty, adds items, and totals in SGD cents', async () => {
    const token = await tokenForNewUser();
    const auth = { Authorization: `Bearer ${token}` };

    const empty = await request(app).get('/api/cart').set(auth);
    expect(empty.status).toBe(200);
    expect(empty.body).toEqual({ items: [], totalCents: 0, currency: 'SGD' });

    // Aurora Wireless Headphones (seed p1) costs 18_900 cents.
    const added = await request(app)
      .post('/api/cart/items')
      .set(auth)
      .send({ productId: 'p1', quantity: 2 });
    expect(added.status).toBe(201);
    expect(added.body.totalCents).toBe(37_800);
    expect(added.body.items[0]).toMatchObject({
      productId: 'p1',
      name: 'Aurora Wireless Headphones',
      priceCents: 18_900,
      quantity: 2,
    });

    // Adding the same product bumps the quantity instead of duplicating.
    const bumped = await request(app)
      .post('/api/cart/items')
      .set(auth)
      .send({ productId: 'p1', quantity: 1 });
    expect(bumped.status).toBe(201);
    expect(bumped.body.items).toHaveLength(1);
    expect(bumped.body.items[0].quantity).toBe(3);
    expect(bumped.body.totalCents).toBe(56_700);
  });

  it('rejects bad input: unknown product, quantity 0, over stock', async () => {
    const token = await tokenForNewUser();
    const auth = { Authorization: `Bearer ${token}` };

    const unknown = await request(app)
      .post('/api/cart/items')
      .set(auth)
      .send({ productId: 'nope', quantity: 1 });
    expect(unknown.status).toBe(404);

    const zero = await request(app)
      .post('/api/cart/items')
      .set(auth)
      .send({ productId: 'p1', quantity: 0 });
    expect(zero.status).toBe(400);

    // p1 has 24 in stock.
    const over = await request(app)
      .post('/api/cart/items')
      .set(auth)
      .send({ productId: 'p1', quantity: 25 });
    expect(over.status).toBe(400);
  });

  it('updates quantity, removes at 0, and clears', async () => {
    const token = await tokenForNewUser();
    const auth = { Authorization: `Bearer ${token}` };

    await request(app).post('/api/cart/items').set(auth).send({ productId: 'p2', quantity: 1 });
    await request(app).post('/api/cart/items').set(auth).send({ productId: 'p9', quantity: 2 });

    const updated = await request(app)
      .patch('/api/cart/items/p9')
      .set(auth)
      .send({ quantity: 1 });
    expect(updated.status).toBe(200);
    expect(updated.body.items.find((i: { productId: string }) => i.productId === 'p9').quantity).toBe(1);

    const missing = await request(app)
      .patch('/api/cart/items/p3')
      .set(auth)
      .send({ quantity: 1 });
    expect(missing.status).toBe(404);

    const zeroed = await request(app)
      .patch('/api/cart/items/p2')
      .set(auth)
      .send({ quantity: 0 });
    expect(zeroed.status).toBe(200);
    expect(zeroed.body.items.some((i: { productId: string }) => i.productId === 'p2')).toBe(false);

    const removed = await request(app).delete('/api/cart/items/p9').set(auth);
    expect(removed.status).toBe(200);
    expect(removed.body.items).toEqual([]);

    const notThere = await request(app).delete('/api/cart/items/p9').set(auth);
    expect(notThere.status).toBe(404);
  });

  it('clears the whole cart', async () => {
    const token = await tokenForNewUser();
    const auth = { Authorization: `Bearer ${token}` };

    await request(app).post('/api/cart/items').set(auth).send({ productId: 'p4', quantity: 3 });
    const cleared = await request(app).delete('/api/cart').set(auth);
    expect(cleared.status).toBe(200);
    expect(cleared.body).toEqual({ items: [], totalCents: 0, currency: 'SGD' });
  });
});

describe('Orders endpoints (no database — in-memory fallback)', () => {
  let counter = 100;

  async function tokenForNewUser(): Promise<string> {
    counter += 1;
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: `order${counter}@example.com`, name: 'Order', password: 'password123' });
    expect(res.status).toBe(201);
    return res.body.token as string;
  }

  it('requires auth', async () => {
    expect((await request(app).get('/api/orders')).status).toBe(401);
    expect((await request(app).post('/api/orders')).status).toBe(401);
  });

  it('rejects checkout with an empty cart', async () => {
    const token = await tokenForNewUser();
    const res = await request(app).post('/api/orders').set({ Authorization: `Bearer ${token}` });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Cart is empty');
  });

  it('checks out the cart, snapshots prices, clears the cart, and lists the order', async () => {
    const token = await tokenForNewUser();
    const auth = { Authorization: `Bearer ${token}` };

    // p1 Aurora Headphones 18_900 x2 + p9 Orbit Mouse 4_900 x1 = 42_700 cents.
    await request(app).post('/api/cart/items').set(auth).send({ productId: 'p1', quantity: 2 });
    await request(app).post('/api/cart/items').set(auth).send({ productId: 'p9', quantity: 1 });

    const created = await request(app).post('/api/orders').set(auth);
    expect(created.status).toBe(201);
    expect(created.body.status).toBe('pending');
    expect(created.body.totalCents).toBe(42_700);
    expect(created.body.currency).toBe('SGD');
    expect(created.body.items).toHaveLength(2);
    expect(created.body.items).toContainEqual(
      expect.objectContaining({
        productId: 'p1',
        productName: 'Aurora Wireless Headphones',
        unitPriceCents: 18_900,
        quantity: 2,
      }),
    );

    // Checkout cleared the cart, so a second checkout has nothing to buy.
    const cart = await request(app).get('/api/cart').set(auth);
    expect(cart.body).toEqual({ items: [], totalCents: 0, currency: 'SGD' });
    expect((await request(app).post('/api/orders').set(auth)).status).toBe(400);

    const listed = await request(app).get('/api/orders').set(auth);
    expect(listed.status).toBe(200);
    expect(listed.body.orders).toHaveLength(1);
    expect(listed.body.orders[0].id).toBe(created.body.id);

    const fetched = await request(app).get(`/api/orders/${created.body.id}`).set(auth);
    expect(fetched.status).toBe(200);
    expect(fetched.body.totalCents).toBe(42_700);
  });

  it('does not show another user’s order', async () => {
    const token = await tokenForNewUser();
    const auth = { Authorization: `Bearer ${token}` };
    await request(app).post('/api/cart/items').set(auth).send({ productId: 'p4', quantity: 1 });
    const created = await request(app).post('/api/orders').set(auth);
    expect(created.status).toBe(201);

    const otherToken = await tokenForNewUser();
    const otherAuth = { Authorization: `Bearer ${otherToken}` };
    expect((await request(app).get(`/api/orders/${created.body.id}`).set(otherAuth)).status).toBe(404);
    const listed = await request(app).get('/api/orders').set(otherAuth);
    expect(listed.body.orders).toEqual([]);
  });
});
