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
