export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  /** Price in SGD cents. */
  priceCents: number;
  currency: 'SGD';
  category: string;
  stock: number;
  imageUrl: string | null;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'customer' | 'admin';
  /** bcrypt hash — never serialised to clients. */
  passwordHash: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
}
