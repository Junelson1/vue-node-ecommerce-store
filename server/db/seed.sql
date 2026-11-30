-- Seed data: 10 realistic products, prices in SGD cents.
-- Run after schema.sql:  psql "$DATABASE_URL" -f db/seed.sql

INSERT INTO products (name, slug, description, price_cents, category, stock, image_url) VALUES
  ('Aurora Wireless Headphones', 'aurora-wireless-headphones', 'Over-ear Bluetooth headphones with active noise cancellation and 40h battery life.', 18900, 'Audio', 24, NULL),
  ('Nimbus Mechanical Keyboard', 'nimbus-mechanical-keyboard', 'Hot-swappable 75% mechanical keyboard with linear switches and PBT keycaps.', 12900, 'Accessories', 40, NULL),
  ('Vertex 27" 4K Monitor', 'vertex-27-4k-monitor', '27-inch 4K IPS monitor, 144Hz, HDR400, USB-C with 65W power delivery.', 54900, 'Monitors', 12, NULL),
  ('Atlas Laptop Stand', 'atlas-laptop-stand', 'CNC aluminium laptop stand, adjustable height, fits 11–17 inch laptops.', 5900, 'Accessories', 60, NULL),
  ('Pulse Smartwatch Series 5', 'pulse-smartwatch-series-5', 'AMOLED smartwatch with GPS, heart-rate and sleep tracking, 10-day battery.', 24900, 'Wearables', 18, NULL),
  ('Echo USB-C Hub 7-in-1', 'echo-usb-c-hub-7-in-1', '7-in-1 USB-C hub: 4K HDMI, 2x USB-A, SD/microSD, 100W pass-through charging.', 6900, 'Accessories', 85, NULL),
  ('Lumen Desk Lamp Pro', 'lumen-desk-lamp-pro', 'Dimmable LED desk lamp with adjustable colour temperature and wireless charging base.', 7900, 'Home Office', 30, NULL),
  ('Trailblazer Backpack 25L', 'trailblazer-backpack-25l', 'Water-resistant 25L backpack with padded 16-inch laptop sleeve and USB port.', 9900, 'Bags', 45, NULL),
  ('Orbit Wireless Mouse', 'orbit-wireless-mouse', 'Ergonomic wireless mouse, 4000 DPI, silent clicks, 18-month battery life.', 4900, 'Accessories', 100, NULL),
  ('Halo Portable Speaker', 'halo-portable-speaker', 'IP67 waterproof portable speaker, 360° sound, 24h playtime, Bluetooth 5.3.', 14900, 'Audio', 22, NULL)
ON CONFLICT (slug) DO NOTHING;
