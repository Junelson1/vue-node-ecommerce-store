import { query } from './pool.js';

/** One cart line: product details joined in, quantity from cart_items. */
export interface CartLine {
  productId: string;
  name: string;
  /** Unit price in SGD cents. */
  priceCents: number;
  imageUrl: string | null;
  quantity: number;
}

export interface Cart {
  items: CartLine[];
  /** Sum of priceCents * quantity, in SGD cents. */
  totalCents: number;
  currency: 'SGD';
}

interface CartRow {
  product_id: string;
  name: string;
  price_cents: number;
  image_url: string | null;
  quantity: number;
}

const CART_COLUMNS = `
  SELECT ci.product_id, p.name, p.price_cents, p.image_url, ci.quantity
  FROM cart_items ci
  JOIN products p ON p.id = ci.product_id
  WHERE ci.user_id = $1
  ORDER BY ci.created_at ASC, p.name ASC
`;

function rowsToCart(rows: CartRow[]): Cart {
  const items: CartLine[] = rows.map((row) => ({
    productId: row.product_id,
    name: row.name,
    priceCents: row.price_cents,
    imageUrl: row.image_url,
    quantity: row.quantity,
  }));
  return {
    items,
    totalCents: items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0),
    currency: 'SGD',
  };
}

/** The user's cart, with product details and the SGD-cent total. */
export async function getCart(userId: string): Promise<Cart> {
  const { rows } = await query<CartRow>(CART_COLUMNS, [userId]);
  return rowsToCart(rows);
}

/** Add a product, bumping the quantity if it is already in the cart. */
export async function addToCart(
  userId: string,
  productId: string,
  quantity: number,
): Promise<Cart> {
  await query(
    `INSERT INTO cart_items (user_id, product_id, quantity)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id, product_id)
     DO UPDATE SET quantity = cart_items.quantity + EXCLUDED.quantity, updated_at = now()`,
    [userId, productId, quantity],
  );
  return getCart(userId);
}

/** Set a line's quantity (0 removes the line). Returns null when not in the cart. */
export async function updateQuantity(
  userId: string,
  productId: string,
  quantity: number,
): Promise<Cart | null> {
  if (quantity <= 0) {
    const removed = await removeFromCart(userId, productId);
    return removed ? getCart(userId) : null;
  }
  const { rowCount } = await query(
    `UPDATE cart_items SET quantity = $3, updated_at = now()
     WHERE user_id = $1 AND product_id = $2`,
    [userId, productId, quantity],
  );
  if (!rowCount) return null;
  return getCart(userId);
}

/** Remove one product from the cart. True when a line was removed. */
export async function removeFromCart(userId: string, productId: string): Promise<boolean> {
  const { rowCount } = await query(
    'DELETE FROM cart_items WHERE user_id = $1 AND product_id = $2',
    [userId, productId],
  );
  return (rowCount ?? 0) > 0;
}

/** Empty the user's cart. */
export async function clearCart(userId: string): Promise<void> {
  await query('DELETE FROM cart_items WHERE user_id = $1', [userId]);
}
