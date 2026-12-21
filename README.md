# Vue Node E-commerce Store

A full-stack e-commerce store built to demonstrate production-style engineering, not a tutorial clone: real authentication, a relational data model, a documented REST API, tests, CI, and a deployed demo (coming in the roadmap below).

> **Status:** Auth, products, cart and orders now read/write PostgreSQL (with a no-database fallback for local dev). Stripe test mode is wired up end to end: PaymentIntent + webhook on the API and a checkout card form on the Orders page — set `STRIPE_SECRET_KEY` and `VITE_STRIPE_PUBLISHABLE_KEY` (test mode) to try a test payment. The admin dashboard is in too: product CRUD, stock management and an all-orders list at `/admin` (admin role only — set it in the database with `UPDATE users SET role = 'admin' WHERE email = 'you@example.com';`).

## The problem

Most portfolio e-commerce demos are a frontend with a fake cart. This project answers the harder question: *can you run a store end to end?* — catalogue, accounts, cart, orders and payments — with code a hiring manager can read in five minutes and a live demo they can click through.

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | Vue 3 + TypeScript + Vite, Vue Router, Pinia |
| Backend | Node.js + Express + TypeScript |
| Database | PostgreSQL via `pg` (pool in `server/src/db/pool.ts`, queries in `server/src/db/`) |
| Auth | JWT + bcryptjs |
| Tests | Vitest + Supertest (server) |
| CI | GitHub Actions — install, typecheck, test on every push |
| Payments | Stripe test mode (PaymentIntent + webhook on the API, Stripe.js card form on the Orders page) |

## Architecture

```mermaid
flowchart LR
  User -->|HTTPS| Client[Vue 3 SPA<br/>Vite + Pinia + Router]
  Client -->|REST / JSON<br/>JWT Bearer| API[Express API<br/>TypeScript]
  API --> Auth[Auth routes<br/>bcrypt + JWT]
  API --> Products[Product routes<br/>CRUD]
  API --> Cart[Cart routes<br/>PostgreSQL + fallback]
  API --> Orders[Order routes<br/>checkout + history]
  API --> DB[(PostgreSQL<br/>users, products,<br/>orders, order_items)]
  API --> Stripe[Stripe test mode<br/>PaymentIntent + webhook]
```

## Project layout

```
vue-node-ecommerce-store/
├── client/                 # Vue 3 + TS + Vite SPA
│   └── src/
│       ├── views/          # Home, ProductDetail, Cart, Login, Register, Admin
│       ├── components/     # ProductCard, AppHeader
│       ├── stores/         # Pinia: products, cart, auth, orders, payments, admin
│       └── router/         # Vue Router
├── server/                 # Express + TS API
│   ├── src/
│   │   ├── routes/         # health, auth, products, cart
│   │   ├── middleware/     # error handler, JWT auth guard
│   │   └── db/             # pg pool, users/products queries, seed fallback list
│   ├── db/
│   │   ├── schema.sql      # users, products, orders, order_items
│   │   └── seed.sql        # 10 realistic products, prices in SGD
│   └── tests/              # API tests (Vitest + Supertest)
└── .github/workflows/ci.yml
```

## How to run

Prerequisites: Node.js 20+, npm, PostgreSQL 15+ (the API starts without a database too, logging a warning and serving the seed list — set `DATABASE_URL` to use Postgres).

```bash
# Backend (port 4000)
cd server
cp .env.example .env   # set JWT_SECRET
npm install
npm run dev

# Frontend (port 5173)
cd client
cp .env.example .env   # set VITE_STRIPE_PUBLISHABLE_KEY (test mode, optional)
npm install
npm run dev
```

Seed the database:

```bash
psql "$DATABASE_URL" -f server/db/schema.sql
psql "$DATABASE_URL" -f server/db/seed.sql
```

Run the tests:

```bash
cd server
npm test
```

## API 

| Method | Route | Notes |
| --- | --- | --- |
| GET | `/api/health` | Liveness check |
| POST | `/api/auth/register` | Email + password, returns JWT (stored in PostgreSQL) |
| POST | `/api/auth/login` | Returns JWT |
| GET | `/api/products` | List seed products, `?category=` filter |
| GET | `/api/products/:id` | Single product |
| POST | `/api/products` | Create (admin only) |
| PATCH | `/api/products/:id` | Update price, stock, name, category (admin only) |
| DELETE | `/api/products/:id` | Deactivate (admin only) |
| GET | `/api/admin/products` | Full catalogue incl. deactivated (admin only) |
| GET | `/api/admin/orders` | Every order, newest first (admin only) |
| GET | `/api/cart` | The user's cart, totals in SGD cents |
| POST | `/api/cart/items` | Add to cart (validates stock) |
| PATCH | `/api/cart/items/:productId` | Set quantity (0 removes) |
| DELETE | `/api/cart/items/:productId` | Remove a line |
| DELETE | `/api/cart` | Clear the cart |
| POST | `/api/orders` | Checkout: order from cart, snapshots prices, decrements stock, clears cart |
| POST | `/api/orders/:id/pay` | Create a Stripe PaymentIntent for a pending order (503 without `STRIPE_SECRET_KEY`) |
| POST | `/api/payments/webhook` | Stripe webhook — `payment_intent.succeeded` marks the order paid (idempotent) |
| GET | `/api/orders` | The user's order history |
| GET | `/api/orders/:id` | One order (own orders only) |

## Roadmap

- [x] Scaffold: client + server shells, DB schema + seed, CI
- [x] Wire Postgres: `pg` pool, users and products served from PostgreSQL (no-database fallback kept for local dev)
- [x] Cart, persisted: cart_items table, add/remove/update, totals in SGD
- [x] Orders + checkout flow: orders/order_items writes, order history page
- [x] Stripe test mode: PaymentIntent, webhook handler (idempotent), order status transitions (pending → paid)
- [x] Client checkout UI: Stripe.js card form on the Orders page, test card 4242 4242 4242 4242
- [x] Admin dashboard: product CRUD UI, stock management, order list (`/admin`, admin role only)
- [x] Deploy: single service serves client + API (see Deploy below); live demo link to add once hosted
- [ ] Polish: search + filters, pagination, unit + integration test coverage

## Deploy

One service serves both parts: the server also serves the built client
(`client/dist`), so the client's relative `/api` calls work without the Vite
dev proxy. Build with `npm run build`, then start with `npm --prefix server start`.

- **Render (free):** one Web Service from this repo — build command
  `npm install --include=dev --prefix server && npm install --include=dev --prefix client && npm run build`
  (server and client dependencies must be installed explicitly; a root
  `npm install` alone does not install them), start command
  `npm --prefix server start`. Set `DATABASE_URL` (Neon free PostgreSQL),
  `JWT_SECRET`, `APP_URL`, and optionally the Stripe test keys. Without
  `DATABASE_URL` the API serves seed data, so the demo still loads, but
  carts and orders won't persist. Live demo:
  https://vue-node-ecommerce-store.onrender.com (free tier sleeps after
  idle, so the first load can take about a minute).

## Decisions (so far)

- **Vue 3, not React** — the author's main frontend framework; the Singapore roles targeted are Vue-first.
- **PostgreSQL, not MongoDB** — the store needs relational integrity (orders ↔ order_items, stock decrements).
- **Prices in SGD** — the target market is Singapore; all seed prices are SGD.
- **One feature per commit, each with a test** — the repo is managed like any normal human-run project: small, focused commits, so the Git history itself shows steady shipping.
