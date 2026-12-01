import { query } from './pool.js';
import type { Product } from '../types.js';

interface ProductRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  price_cents: number;
  currency: string;
  category: string;
  stock: number;
  image_url: string | null;
}

function rowToProduct(row: ProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    priceCents: row.price_cents,
    currency: 'SGD',
    category: row.category,
    stock: row.stock,
    imageUrl: row.image_url,
  };
}

/** Active products, optionally filtered by category (case-insensitive). */
export async function listProducts(category?: string): Promise<Product[]> {
  const { rows } = category
    ? await query<ProductRow>(
        `SELECT id, name, slug, description, price_cents, currency, category, stock, image_url
         FROM products WHERE is_active = TRUE AND lower(category) = lower($1)
         ORDER BY created_at ASC, name ASC`,
        [category],
      )
    : await query<ProductRow>(
        `SELECT id, name, slug, description, price_cents, currency, category, stock, image_url
         FROM products WHERE is_active = TRUE
         ORDER BY created_at ASC, name ASC`,
      );
  return rows.map(rowToProduct);
}

/** One product by UUID or slug. */
export async function getProduct(idOrSlug: string): Promise<Product | null> {
  const { rows } = await query<ProductRow>(
    `SELECT id, name, slug, description, price_cents, currency, category, stock, image_url
     FROM products WHERE is_active = TRUE AND (id::text = $1 OR slug = $1) LIMIT 1`,
    [idOrSlug],
  );
  return rows.length ? rowToProduct(rows[0]) : null;
}
