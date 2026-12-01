# Build log — Initial scaffold (30 Nov 2026)

## What was built

- Monorepo-ish layout at `~/workspace/projects/vue-node-ecommerce-store/`:
  - `client/` — Vite + Vue 3 + TypeScript, Vue Router, Pinia. Views: Home/product list
    (with category filter), Product detail, Cart, Login, Register. Components:
    `AppHeader`, `ProductCard`. Plain CSS (no Tailwind — kept simple for now.
  - `server/` — Express + TypeScript. `src/app.ts` (app factory), `src/index.ts`,
    routes for health, auth, products, cart; middleware for JWT auth guard and
    error handling; `src/db/seedProducts.ts` (10 products, SGD prices).
  - `server/db/schema.sql` — users, products, orders, order_items with indexes,
    checks, foreign keys. Prices in SGD cents.
  - `server/db/seed.sql` — 10 realistic products, prices in SGD.
  - `server/tests/api.test.ts` — 7 API tests (health, product list/filter/404,
    register+login JWT, short-password rejection, cart requires auth).
  - `.github/workflows/ci.yml` — server typecheck + tests, client typecheck + build.
  - Root `README.md` (case-study style: problem, stack, Mermaid architecture,
    how to run, API table, roadmap), root `package.json`, `.gitignore`, MIT LICENSE.

## PostgreSQL wiring (1 Dec 2026)

- `server/src/db/pool.ts` — lazy `pg` Pool from `DATABASE_URL`, with a local
  dev fallback (`postgres://postgres:postgres@localhost:5432/ecommerce_store`).
  Importing it never opens a connection; idle-client errors are logged, not fatal.
- `server/src/db/users.ts` + `server/src/routes/auth.ts` — register/login now
  query the `users` table (bcrypt hashes, JWT as before). Duplicate email returns
  409, including a `23505` unique-violation race.
- `server/src/db/products.ts` + `server/src/routes/products.ts` — product list,
  category filter and get-by-id/slug now query the `products` table
  (`is_active` only, SGD-cent prices, same API shape as before).
  `src/db/seedProducts.ts` is kept only as the no-database fallback list.
- Graceful degradation: with no database reachable, the server still starts,
  logs a clear `[db] database unavailable` / `[auth]` / `[products]` warning
  once per area, and serves the in-memory users and seed product list.
  No live PostgreSQL was available here, so the database path is
  code-reviewed and typechecked but not yet run against a real database.

## What was verified (locally, 1 Dec 2026)

- Server: `npm run typecheck` clean; `npm test` — 7/7 tests pass (Vitest);
  `npm run build` (tsc) clean.
- Client: `npm run typecheck` (`vue-tsc --noEmit`) clean.
- Smoke test of the built server with no database: `GET /api/health` → ok,
  `GET /api/products?category=Audio` → 2 products, SGD prices,
  `POST /api/auth/register` → 201 with a JWT; the server logs the
  database-unavailable warning and keeps serving.
- To verify against a real database: start Postgres, run
  `psql "$DATABASE_URL" -f db/schema.sql -f db/seed.sql`, set `DATABASE_URL`,
  then `npm run dev` — register/login and product list should hit the tables.

## What is stubbed / TODO (next commits, in order)

- Persisted cart: `cart_items` table, add/remove/update endpoints, SGD-cent
  totals, client cart syncs with the API.
- Orders + checkout flow: create an order from the cart, decrement stock,
  order-history page.
- Stripe test mode: PaymentIntent, idempotent webhook, order status
  pending → paid.
- Admin dashboard: product CRUD UI, stock management, order list, admin role guard.
- Polish + deploy: search/filters/pagination, more tests, deploy the frontend
  and API and link the live demo in the README.
- Cart routes still return 501 / empty cart; product create returns 501.
- No deployment yet; no live demo link in README yet.
- Client cart is local-only (Pinia); server sync lands with persisted cart.

## Blockers

- No live PostgreSQL here, so the database code path has not been exercised
  against a real database yet (see verification above).
- GitHub push is not done from here — the user approves pushes once, when all
  the work is done. These commits are local only for now.
