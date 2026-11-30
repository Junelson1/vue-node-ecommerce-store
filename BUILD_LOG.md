# Build log — Day 1 scaffold (30 Nov 2026)

## What was built

- Monorepo-ish layout at `~/workspace/projects/vue-node-ecommerce-store/`:
  - `client/` — Vite + Vue 3 + TypeScript, Vue Router, Pinia. Views: Home/product list
    (with category filter), Product detail, Cart, Login, Register. Components:
    `AppHeader`, `ProductCard`. Plain CSS (no Tailwind — kept simple for Day 1).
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

## What was verified (locally, 30 Nov 2026)

- Server: `npm install` OK; `npm run typecheck` clean (exit 0);
  `npm test` — 7/7 tests pass (Vitest); `npm run build` (tsc) clean;
  smoke test of the built server: `GET /api/health` → `{"status":"ok",...}`,
  `GET /api/products?category=Audio` → 2 products, SGD prices.
- Client: `npm install` OK; `npm run build` — `vue-tsc --noEmit` clean,
  Vite production build succeeds (46 modules, dist output).
- No live PostgreSQL was used — the API currently serves the in-memory seed list.

## What is stubbed / TODO (next commits)

- Auth + products use in-memory stores, not PostgreSQL (Day 2).
- Cart routes return 501 / empty cart (Day 3: persist cart_items).
- Product create route returns 501 (Day 6: admin CRUD).
- No orders/checkout, no Stripe (Days 4–5).
- No deployment yet (Day 7); no live demo link in README yet.
- Client cart is local-only (Pinia); server sync lands Day 3.

## Blockers

- **GitHub push is blocked**: the GitHub App is not installed / no repo selected,
  so `create_repository` returns 403. This scaffold is committed LOCALLY only
  (no remote). Once Junelson installs the app and picks the repo, push this
  history to `Junelson1/vue-node-ecommerce-store` (or the repo name he chooses).
