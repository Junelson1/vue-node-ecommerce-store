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

/** All products for the admin dashboard, including deactivated ones. */
export async function listProductsAdmin(): Promise<(Product & { isActive: boolean })[]> {
  const { rows } = await query<ProductRow & { is_active: boolean }>(
    `SELECT id, name, slug, description, price_cents, currency, category, stock, image_url, is_active
     FROM products ORDER BY created_at ASC, name ASC`,
  );
  return rows.map((row) => ({ ...rowToProduct(row), isActive: row.is_active }));
}

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export interface NewProductInput {
  name: string;
  description?: string;
  priceCents: number;
  category: string;
  stock: number;
  imageUrl?: string | null;
}

/** Insert a product. Caller validates the input first. */
export async function createProduct(input: NewProductInput): Promise<Product> {
  const slug = slugify(input.name);
  const { rows } = await query<ProductRow>(
    `INSERT INTO products (name, slug, description, price_cents, currency, category, stock, image_url)
     VALUES ($1, $2, $3, $4, 'SGD', $5, $6, $7)
     RETURNING id, name, slug, description, price_cents, currency, category, stock, image_url`,
    [
      input.name,
      slug,
      input.description ?? '',
      input.priceCents,
      input.category,
      input.stock,
      input.imageUrl ?? null,
    ],
  );
  return rowToProduct(rows[0]);
}

export interface UpdateProductInput {
  name?: string;
  description?: string;
  priceCents?: number;
  category?: string;
  stock?: number;
  imageUrl?: string | null;
}

/** Patch a product by id or slug. Returns null when it does not exist. */
export async function updateProduct(
  idOrSlug: string,
  input: UpdateProductInput,
): Promise<Product | null> {
  const sets: string[] = [];
  const values: unknown[] = [];
  const push = (sql: string, value: unknown) => {
    values.push(value);
    sets.push(`${sql} = $${values.length}`);
  };
  if (input.name !== undefined) {
    push('name', input.name);
    push('slug', slugify(input.name));
  }
  if (input.description !== undefined) push('description', input.description);
  if (input.priceCents !== undefined) push('price_cents', input.priceCents);
  if (input.category !== undefined) push('category', input.category);
  if (input.stock !== undefined) push('stock', input.stock);
  if (input.imageUrl !== undefined) push('image_url', input.imageUrl);
  if (sets.length === 0) return getProduct(idOrSlug);
  values.push(idOrSlug);
  const { rows } = await query<ProductRow>(
    `UPDATE products SET ${sets.join(', ')}, updated_at = now()
     WHERE is_active = TRUE AND (id::text = $${values.length} OR slug = $${values.length})
     RETURNING id, name, slug, description, price_cents, currency, category, stock, image_url`,
    values,
  );
  return rows.length ? rowToProduct(rows[0]) : null;
}

/** Soft-delete a product (is_active = FALSE). Returns false when it does not exist. */
export async function deleteProduct(idOrSlug: string): Promise<boolean> {
  const { rowCount } = await query(
    `UPDATE products SET is_active = FALSE, updated_at = now()
     WHERE is_active = TRUE AND (id::text = $1 OR slug = $1)`,
    [idOrSlug],
  );
  return (rowCount ?? 0) > 0;
}
