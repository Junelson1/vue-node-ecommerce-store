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

## Persisted cart (1 Dec 2026)

- `server/db/schema.sql` — new `cart_items` table: `id` UUID PK, `user_id`
  REFERENCES users ON DELETE CASCADE, `product_id` REFERENCES products,
  `quantity` CHECK (> 0), UNIQUE (user_id, product_id), timestamps, index on
  user_id. Commit `daf5a62` — "feat: add cart_items table to schema".
- `server/src/db/cart.ts` — `getCart` (joins products for name/price/image,
  totals in SGD cents), `addToCart` (upsert, bumps quantity on conflict),
  `updateQuantity` (0 removes the line), `removeFromCart`, `clearCart`.
  Commit `24a87b9` — "feat: add cart database queries".
- `server/src/routes/cart.ts` — real endpoints behind `requireAuth`, all
  returning `{ items, totalCents, currency: 'SGD' }`: GET `/`, POST `/items`
  (validates product exists and is active, quantity 1..stock → 400/404),
  PATCH `/items/:productId` (0 removes the line), DELETE `/items/:productId`,
  DELETE `/` (clear). When no database is reachable, each handler logs a
  `[cart]` warning once and falls back to a per-user in-memory cart backed by
  the seed product list — same shape, same validation. Commit `739d579` —
  "feat: persist cart endpoints in PostgreSQL".
- Client cart sync: `client/src/stores/cart.ts` now holds server-shaped lines
  (`productId, name, priceCents, imageUrl, quantity`), fetches the cart after
  login/register (called from `client/src/stores/auth.ts`, dynamic import to
  avoid a store cycle; logout drops back to the local cart), and calls the API
  for add/update/remove/clear with the stored JWT — falling back to the
  previous local-only behaviour with a console warning when logged out or the
  API is unreachable. `client/src/views/CartView.vue` uses the server lines
  with +/− quantity buttons and fetches the cart on mount.
  Commit `1496a4c` — "feat: sync client cart with server API".
- `server/tests/api.test.ts` — 4 new cart tests (11 total): empty cart, add
  and bump quantity with SGD-cent totals, bad input (unknown product, quantity
  0, over stock), update/remove-at-0/clear. They run against the in-memory
  fallback with no database present. Commit `ef1fef8` —
  "test: cover cart endpoints".
- Nothing was pushed to GitHub in this run; the 5 commits above are local only.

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

## Persisted cart — verified (locally, 1 Dec 2026)

- After each commit: server `npm run typecheck` clean, server `npm test`
  7/7 then 11/11 passing, client `npm run typecheck` (`vue-tsc --noEmit`)
  clean. One typecheck failure was fixed along the way (Express 5 types
  `req.params.productId` as `string | string[]`; cast to `string` in the
  PATCH/DELETE handlers).
- Final run: server typecheck clean, `npm test` — 11/11 tests pass (Vitest),
  client typecheck clean.
- No live PostgreSQL was available here, so the database path is
  code-reviewed and typechecked but not yet run against a real database; the
  new tests exercise the in-memory fallback path only. To verify against a
  real database: start Postgres, run
  `psql "$DATABASE_URL" -f db/schema.sql -f db/seed.sql`, set `DATABASE_URL`,
  then register/login, add items, and check the rows land in `cart_items`.

## Orders + checkout (2 Dec 2026)

- `server/src/db/orders.ts` — `createOrderFromCart` (one transaction: snapshot
  cart lines with name/price at checkout, insert order + order_items, decrement
  stock, clear the cart; `EmptyCartError` on an empty cart), `listOrders`,
  `getOrder` (own orders only). Commit `8374d05` — "feat: add orders database
  queries".
- `server/src/routes/orders.ts` — `POST /api/orders` (201, 400 on an empty cart),
  `GET /api/orders`, `GET /api/orders/:id` (404 for another user's order), all
  behind `requireAuth`. When no database is reachable, checkout reads the
  in-memory cart (new `getMemoryCart` / `clearMemoryCart` exports in
  `server/src/routes/cart.ts`) and keeps orders in memory. Commit `0e7b2b3` —
  "feat: add checkout order endpoints".
- Client: `client/src/stores/orders.ts` (fetch + checkout, refreshes the cart
  after checkout), `client/src/views/OrdersView.vue` (order history with
  confirmation banner), `/orders` route, Orders link in the header, and the
  Cart view's Checkout button now places the order and navigates to `/orders`.
  Orders stay `pending` until Stripe test mode lands. Commit `5edf0a1` —
  "feat: add client orders store and checkout".
- `server/tests/api.test.ts` — 4 new order tests (15 total): auth required,
  empty-cart checkout rejected, checkout snapshots prices/totals and clears
  the cart, another user cannot see the order. They run against the in-memory
  fallback with no database present. Commit `ac84116` —
  "test: cover order endpoints".

## What was verified (locally, 2 Dec 2026)

- Server: `npm run typecheck` clean; `npm test` — 15/15 tests pass (Vitest);
  `npm run build` (tsc) clean.
- Client: `npm run typecheck` (`vue-tsc --noEmit`) clean; `npm run build`
  (vue-tsc + Vite) clean.
- No live PostgreSQL was available here, so the database path is
  code-reviewed and typechecked but not yet run against a real database; the
  new tests exercise the in-memory fallback path only. To verify against a
  real database: start Postgres, run
  `psql "$DATABASE_URL" -f db/schema.sql -f db/seed.sql`, set `DATABASE_URL`,
  then register/login, add items, check out, and confirm the rows land in
  `orders` / `order_items` and stock drops.
- Nothing was pushed to GitHub in this run; the 5 commits above are local only.

## What is stubbed / TODO (next commits, in order)

- Stripe test mode: PaymentIntent, idempotent webhook, order status
  pending → paid.
- Admin dashboard: product CRUD UI, stock management, order list, admin role guard.
- Polish + deploy: search/filters/pagination, more tests, deploy the frontend
  and API and link the live demo in the README.
- Cart persistence against a real database: run the schema + seed against
  Postgres and confirm cart rows land in `cart_items` (see verification above).
- Product create still returns 501.
- No deployment yet; no live demo link in README yet.

## Blockers

- No live PostgreSQL here, so the database code path has not been exercised
  against a real database yet (see verification above).
- GitHub push is not done from here — the user approves pushes once, when all
  the work is done. These commits are local only for now.

## Buy from chat — Stripe Checkout (11 Dec 2026, local only, not pushed)

- POST /api/orders/:orderId/checkout (auth) creates a Stripe Checkout
  Session for a pending order (SGD line items from the order, metadata
  order_id) and returns the hosted checkout URL + session id. Without
  STRIPE_SECRET_KEY it answers 503, same as the pay endpoint.
- Webhook handles checkout.session.completed: marks the order paid via
  metadata order_id (falling back to the session's payment_intent),
  idempotently, and records the intent id on the order. Signature
  verification behaviour unchanged.
- POST /api/chat/buy (auth) is the one-call chat shortcut: body
  { productId, quantity } validates the product (404 unknown/inactive,
  409 over stock, 400 bad quantity), creates a pending order for that
  product, and returns the Checkout Session URL. Without a Stripe key
  it still creates the order and answers 503 with the order id.
- New db helpers: createOrderForProduct (single-product order in a
  transaction, decrements stock) + markOrderPaid (by order id);
  in-memory mirrors createMemoryOrderForProduct + markMemoryOrderPaid.
  createCheckoutSession is shared by the checkout and chat endpoints.
- Success/cancel redirect URLs come from APP_URL (default
  http://localhost:3000): /checkout/success?session_id=... and
  /checkout/cancelled?order_id=... — no client success/cancel page
  exists yet; add one before going live.
- Verified 11 Dec: server typecheck clean, client typecheck clean,
  full server suite 39/39 tests pass (28 before + 11 new: checkout
  401/404/503/409, webhook checkout.session.completed marking paid +
  idempotent redelivery, chat buy 401/400/404/409 + order created on
  503). No live PostgreSQL here, so the database path is typechecked
  and code-reviewed but only the in-memory fallback is exercised by
  tests. No Stripe keys used or committed (test mode only).
- Local commits (not pushed): fc44a8a add single-product order helpers,
  395a3b8 add checkout session endpoint, 060c028 handle checkout
  session completed webhook, 2320745 add chat buy endpoint, 692ca02
  cover checkout and chat buy with tests.
- Still to go live: deploy (Render), then set STRIPE_SECRET_KEY
  (test mode) + STRIPE_WEBHOOK_SECRET + APP_URL on the server, and
  register the webhook endpoint in Stripe.

## UI/UX refresh (21 Dec 2026, local only, not pushed)

- Applied a proper design system to the client (plain CSS, no new
  dependencies): semantic colour tokens (emerald primary, orange CTA,
  mint background), Rubik headings + Nunito Sans body from Google
  Fonts, block layout with large sections, bold hover states and
  220ms transitions.
- Home gained a hero with a shop CTA, category filter chips (same
  filter behaviour as the old select), benefit blocks, and loading /
  empty / error states with retry. Product cards got a media area
  (imageUrl when set, SVG placeholder otherwise), stock states
  (in stock / only N left / out of stock) and an "Added" confirmation.
- Restyled product detail (two-column), cart (line items, quantity
  steppers, order summary panel, empty state), orders (order cards,
  status badges, payment box), login/register (auth card,
  autocomplete attributes), checkout success/cancelled (result card
  with SVG icon) and the admin dashboard (form grid, product rows,
  order cards). Header got an SVG logo mark and a cart count badge;
  footer is now a dark block.
- Accessibility pass: no emoji icons (inline SVG, aria-hidden when
  decorative), visible focus rings, 44px+ touch targets, aria-labels
  on icon/quantity controls, aria-pressed on filter chips, contrast
  kept at 4.5:1+ for text (darker primary/accent shades for buttons),
  prefers-reduced-motion respected, responsive down to small phones.
- No server, route or data-contract changes. README deploy section
  corrected to the build command Render actually uses (explicit
  server/client installs) plus the live demo link.
- Verified 21 Dec: client typecheck clean, client build succeeds,
  server suite 39/39 tests pass, and a local smoke run of the built
  server served the home page (200) and /api/products. Not pushed or
  deployed — waiting on the user's approval, as usual.
