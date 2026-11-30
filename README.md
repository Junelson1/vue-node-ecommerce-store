# Vue Node E-commerce Store

A full-stack e-commerce store built to demonstrate production-style engineering, not a tutorial clone: real authentication, a relational data model, a documented REST API, tests, CI, and a deployed demo (coming in the roadmap below).

> **Status:** Day 1 scaffold — the app shell, API skeleton, database schema and CI are in place. Product/cart/checkout features land in small daily commits (see Roadmap).

## The problem

Most portfolio e-commerce demos are a frontend with a fake cart. This project answers the harder question: *can you run a store end to end?* — catalogue, accounts, cart, orders and payments — with code a hiring manager can read in five minutes and a live demo they can click through.

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | Vue 3 + TypeScript + Vite, Vue Router, Pinia |
| Backend | Node.js + Express + TypeScript |
| Database | PostgreSQL (schema + seed SQL; Prisma/Drizzle not yet wired — see Roadmap) |
| Auth | JWT + bcryptjs |
| Tests | Vitest + Supertest (server) |
| CI | GitHub Actions — install, typecheck, test on every push |
| Payments | Stripe test mode (planned, not yet integrated) |

## Architecture

```mermaid
flowchart LR
  User -->|HTTPS| Client[Vue 3 SPA<br/>Vite + Pinia + Router]
  Client -->|REST / JSON<br/>JWT Bearer| API[Express API<br/>TypeScript]
  API --> Auth[Auth routes<br/>bcrypt + JWT]
  API --> Products[Product routes<br/>CRUD]
  API --> Cart[Cart routes<br/>stubbed]
  API --> Orders[Order routes<br/>planned]
  API --> DB[(PostgreSQL<br/>users, products,<br/>orders, order_items)]
  API --> Stripe[Stripe test mode<br/>planned]
```

## Project layout

```
vue-node-ecommerce-store/
├── client/                 # Vue 3 + TS + Vite SPA
│   └── src/
│       ├── views/          # Home, ProductDetail, Cart, Login, Register
│       ├── components/     # ProductCard, AppHeader
│       ├── stores/         # Pinia: products, cart, auth
│       └── router/         # Vue Router
├── server/                 # Express + TS API
│   ├── src/
│   │   ├── routes/         # health, auth, products, cart
│   │   ├── middleware/     # error handler, JWT auth guard
│   │   └── db/             # seed data (in-memory until Postgres is wired)
│   ├── db/
│   │   ├── schema.sql      # users, products, orders, order_items
│   │   └── seed.sql        # 10 realistic products, prices in SGD
│   └── tests/              # API tests (Vitest + Supertest)
└── .github/workflows/ci.yml
```

## How to run

Prerequisites: Node.js 20+, npm, PostgreSQL 15+ (only needed once the DB is wired — Day 1 runs without it).

```bash
# Backend (port 4000)
cd server
cp .env.example .env   # set JWT_SECRET
npm install
npm run dev

# Frontend (port 5173)
cd client
npm install
npm run dev
```

Seed the database (once Postgres is wired):

```bash
psql "$DATABASE_URL" -f server/db/schema.sql
psql "$DATABASE_URL" -f server/db/seed.sql
```

Run the tests:

```bash
cd server
npm test
```

## API (Day 1)

| Method | Route | Notes |
| --- | --- | --- |
| GET | `/api/health` | Liveness check |
| POST | `/api/auth/register` | Email + password, returns JWT (in-memory store until DB wired) |
| POST | `/api/auth/login` | Returns JWT |
| GET | `/api/products` | List seed products, `?category=` filter |
| GET | `/api/products/:id` | Single product |
| POST | `/api/products` | Create (auth required, placeholder) |
| GET | `/api/cart` | Stub — returns empty cart, TODO |
| POST | `/api/cart/items` | Stub — TODO |

## Roadmap

- [x] Day 1 — Scaffold: client + server shells, DB schema + seed, CI
- [ ] Day 2 — Wire Postgres: `pg` pool, replace in-memory product/auth stores with real queries
- [ ] Day 3 — Cart, persisted: cart_items table, add/remove/update, totals in SGD
- [ ] Day 4 — Orders + checkout flow: orders/order_items writes, order history page
- [ ] Day 5 — Stripe test mode: PaymentIntent, webhook handler (idempotent), order status transitions
- [ ] Day 6 — Admin dashboard: product CRUD UI, stock management, order list
- [ ] Day 7 — Polish: search + filters, pagination, unit + integration test coverage, deploy (frontend + API) and link the live demo here

## Decisions (so far)

- **Vue 3, not React** — the author's main frontend framework; the Singapore roles targeted are Vue-first.
- **PostgreSQL, not MongoDB** — the store needs relational integrity (orders ↔ order_items, stock decrements).
- **Prices in SGD** — the target market is Singapore; all seed prices are SGD.
- **Small daily commits** — one feature per commit, each with a test, so the Git history itself shows steady shipping.
