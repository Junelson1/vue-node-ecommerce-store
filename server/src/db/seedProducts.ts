import type { Product } from '../types.js';

/**
 * Seed catalogue, mirrored from db/seed.sql.
 * This list is now only the fallback served when no database is
 * reachable (see server/src/routes/products.ts). With a database,
 * products come from the products table via src/db/products.ts.
 */
export const seedProducts: Product[] = [
  { id: 'p1', name: 'Aurora Wireless Headphones', slug: 'aurora-wireless-headphones', description: 'Over-ear Bluetooth headphones with active noise cancellation and 40h battery life.', priceCents: 18900, currency: 'SGD', category: 'Audio', stock: 24, imageUrl: null },
  { id: 'p2', name: 'Nimbus Mechanical Keyboard', slug: 'nimbus-mechanical-keyboard', description: 'Hot-swappable 75% mechanical keyboard with linear switches and PBT keycaps.', priceCents: 12900, currency: 'SGD', category: 'Accessories', stock: 40, imageUrl: null },
  { id: 'p3', name: 'Vertex 27" 4K Monitor', slug: 'vertex-27-4k-monitor', description: '27-inch 4K IPS monitor, 144Hz, HDR400, USB-C with 65W power delivery.', priceCents: 54900, currency: 'SGD', category: 'Monitors', stock: 12, imageUrl: null },
  { id: 'p4', name: 'Atlas Laptop Stand', slug: 'atlas-laptop-stand', description: 'CNC aluminium laptop stand, adjustable height, fits 11–17 inch laptops.', priceCents: 5900, currency: 'SGD', category: 'Accessories', stock: 60, imageUrl: null },
  { id: 'p5', name: 'Pulse Smartwatch Series 5', slug: 'pulse-smartwatch-series-5', description: 'AMOLED smartwatch with GPS, heart-rate and sleep tracking, 10-day battery.', priceCents: 24900, currency: 'SGD', category: 'Wearables', stock: 18, imageUrl: null },
  { id: 'p6', name: 'Echo USB-C Hub 7-in-1', slug: 'echo-usb-c-hub-7-in-1', description: '7-in-1 USB-C hub: 4K HDMI, 2x USB-A, SD/microSD, 100W pass-through charging.', priceCents: 6900, currency: 'SGD', category: 'Accessories', stock: 85, imageUrl: null },
  { id: 'p7', name: 'Lumen Desk Lamp Pro', slug: 'lumen-desk-lamp-pro', description: 'Dimmable LED desk lamp with adjustable colour temperature and wireless charging base.', priceCents: 7900, currency: 'SGD', category: 'Home Office', stock: 30, imageUrl: null },
  { id: 'p8', name: 'Trailblazer Backpack 25L', slug: 'trailblazer-backpack-25l', description: 'Water-resistant 25L backpack with padded 16-inch laptop sleeve and USB port.', priceCents: 9900, currency: 'SGD', category: 'Bags', stock: 45, imageUrl: null },
  { id: 'p9', name: 'Orbit Wireless Mouse', slug: 'orbit-wireless-mouse', description: 'Ergonomic wireless mouse, 4000 DPI, silent clicks, 18-month battery life.', priceCents: 4900, currency: 'SGD', category: 'Accessories', stock: 100, imageUrl: null },
  { id: 'p10', name: 'Halo Portable Speaker', slug: 'halo-portable-speaker', description: 'IP67 waterproof portable speaker, 360° sound, 24h playtime, Bluetooth 5.3.', priceCents: 14900, currency: 'SGD', category: 'Audio', stock: 22, imageUrl: null },
];
