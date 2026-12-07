import express from 'express';
import { adminRouter } from './routes/admin.js';
import { authRouter } from './routes/auth.js';
import { cartRouter } from './routes/cart.js';
import { ordersRouter } from './routes/orders.js';
import { payRouter, webhookHandler } from './routes/payments.js';
import { productsRouter } from './routes/products.js';
import { errorHandler, notFound } from './middleware/errors.js';

export function createApp() {
  const app = express();

  // The Stripe webhook needs the raw body for signature verification,
  // so it is mounted before express.json().
  app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), webhookHandler);

  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'vue-node-ecommerce-store' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/products', productsRouter);
  app.use('/api/cart', cartRouter);
  app.use('/api/orders', ordersRouter);
  app.use('/api/orders', payRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
