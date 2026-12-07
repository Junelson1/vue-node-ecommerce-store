import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { signToken } from '../src/middleware/auth.js';

const app = createApp();

// Tokens are minted directly: registration always creates customers,
// and there is no sign-up route for admins (role is set in the database).
const adminAuth = { Authorization: `Bearer ${signToken('admin-1', 'admin')}` };
const customerAuth = { Authorization: `Bearer ${signToken('customer-1', 'customer')}` };

describe('Admin product CRUD (no database — in-memory fallback)', () => {
  it('rejects unauthenticated requests with 401', async () => {
    const res = await request(app)
      .post('/api/products')
      .send({ name: 'Nope', category: 'Audio', priceCents: 100, stock: 1 });
    expect(res.status).toBe(401);
  });

  it('rejects customers with 403', async () => {
    const res = await request(app)
      .post('/api/products')
      .set(customerAuth)
      .send({ name: 'Nope', category: 'Audio', priceCents: 100, stock: 1 });
    expect(res.status).toBe(403);
  });

  it('rejects invalid input with 400', async () => {
    const noName = await request(app)
      .post('/api/products')
      .set(adminAuth)
      .send({ category: 'Audio', priceCents: 100, stock: 1 });
    expect(noName.status).toBe(400);

    const negativePrice = await request(app)
      .post('/api/products')
      .set(adminAuth)
      .send({ name: 'Bad Price', category: 'Audio', priceCents: -5, stock: 1 });
    expect(negativePrice.status).toBe(400);

    const negativeStock = await request(app)
      .post('/api/products')
      .set(adminAuth)
      .send({ name: 'Bad Stock', category: 'Audio', priceCents: 100, stock: -1 });
    expect(negativeStock.status).toBe(400);
  });

  it('creates, updates stock and price, then deactivates a product', async () => {
    const created = await request(app)
      .post('/api/products')
      .set(adminAuth)
      .send({
        name: 'Admin Test Keyboard',
        description: 'Created by the admin test',
        category: 'Accessories',
        priceCents: 9900,
        stock: 5,
      });
    expect(created.status).toBe(201);
    expect(created.body.product).toMatchObject({
      name: 'Admin Test Keyboard',
      slug: 'admin-test-keyboard',
      priceCents: 9900,
      stock: 5,
    });
    const id = created.body.product.id as string;

    const updated = await request(app)
      .patch(`/api/products/${id}`)
      .set(adminAuth)
      .send({ stock: 3, priceCents: 8900 });
    expect(updated.status).toBe(200);
    expect(updated.body.product).toMatchObject({ stock: 3, priceCents: 8900 });

    const customerPatch = await request(app)
      .patch(`/api/products/${id}`)
      .set(customerAuth)
      .send({ stock: 99 });
    expect(customerPatch.status).toBe(403);

    const deleted = await request(app).delete(`/api/products/${id}`).set(adminAuth);
    expect(deleted.status).toBe(200);
    expect(deleted.body.deleted).toBe(true);

    // Deactivated products no longer show on the public catalogue.
    const gone = await request(app).get(`/api/products/${id}`);
    expect(gone.status).toBe(404);
  });

  it('returns 404 when updating or deleting an unknown product', async () => {
    const updated = await request(app)
      .patch('/api/products/does-not-exist')
      .set(adminAuth)
      .send({ stock: 1 });
    expect(updated.status).toBe(404);

    const deleted = await request(app).delete('/api/products/does-not-exist').set(adminAuth);
    expect(deleted.status).toBe(404);
  });
});

describe('Admin orders list', () => {
  it('rejects customers with 403 and serves admins', async () => {
    const customer = await request(app).get('/api/admin/orders').set(customerAuth);
    expect(customer.status).toBe(403);

    const admin = await request(app).get('/api/admin/orders').set(adminAuth);
    expect(admin.status).toBe(200);
    expect(Array.isArray(admin.body.orders)).toBe(true);
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/admin/orders');
    expect(res.status).toBe(401);
  });
});
