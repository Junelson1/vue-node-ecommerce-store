import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useAuthStore } from './auth'
import type { Product } from './products'

export interface AdminProduct extends Product {
  isActive: boolean
}

export interface AdminOrderItem {
  productId: string
  productName: string
  unitPriceCents: number
  quantity: number
}

export interface AdminOrder {
  id: string
  userId: string
  status: 'pending' | 'paid' | 'fulfilled' | 'cancelled' | 'refunded'
  totalCents: number
  currency: 'SGD'
  items: AdminOrderItem[]
  createdAt: string
}

export interface NewProduct {
  name: string
  description: string
  priceCents: number
  category: string
  stock: number
}

/**
 * Admin dashboard data (GET /api/admin/*, product CRUD on /api/products).
 * Every call needs an admin JWT; non-admins get 403 from the server.
 */
export const useAdminStore = defineStore('admin', () => {
  const products = ref<AdminProduct[]>([])
  const orders = ref<AdminOrder[]>([])
  const loading = ref(false)
  const error = ref('')

  function authHeaders(): Record<string, string> {
    const auth = useAuthStore()
    return {
      'Content-Type': 'application/json',
      ...(auth.token ? { Authorization: `Bearer ${auth.token}` } : {}),
    }
  }

  async function fetchAll() {
    const auth = useAuthStore()
    if (!auth.token || !auth.isAdmin) {
      products.value = []
      orders.value = []
      return
    }
    loading.value = true
    error.value = ''
    try {
      const [productsRes, ordersRes] = await Promise.all([
        fetch('/api/admin/products', { headers: authHeaders() }),
        fetch('/api/admin/orders', { headers: authHeaders() }),
      ])
      if (!productsRes.ok) throw new Error(`Failed to load products (${productsRes.status})`)
      if (!ordersRes.ok) throw new Error(`Failed to load orders (${ordersRes.status})`)
      products.value = ((await productsRes.json()) as { products: AdminProduct[] }).products
      orders.value = ((await ordersRes.json()) as { orders: AdminOrder[] }).orders
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to load admin data'
    } finally {
      loading.value = false
    }
  }

  /** Create a product. Returns an error message, or null on success. */
  async function createProduct(input: NewProduct): Promise<string | null> {
    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(input),
      })
      const data = await res.json()
      if (!res.ok) return data.error ?? 'Could not create product'
      products.value = [data.product as AdminProduct, ...products.value]
      return null
    } catch {
      return 'Could not create product — please try again'
    }
  }

  /** Update price/stock/etc. Returns an error message, or null on success. */
  async function updateProduct(
    id: string,
    patch: Partial<NewProduct>,
  ): Promise<string | null> {
    try {
      const res = await fetch(`/api/products/${id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify(patch),
      })
      const data = await res.json()
      if (!res.ok) return data.error ?? 'Could not update product'
      const i = products.value.findIndex((p) => p.id === id)
      if (i >= 0) products.value[i] = { ...products.value[i], ...(data.product as Product) }
      return null
    } catch {
      return 'Could not update product — please try again'
    }
  }

  /** Deactivate a product. Returns an error message, or null on success. */
  async function deleteProduct(id: string): Promise<string | null> {
    try {
      const res = await fetch(`/api/products/${id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      })
      const data = await res.json()
      if (!res.ok) return data.error ?? 'Could not remove product'
      const i = products.value.findIndex((p) => p.id === id)
      if (i >= 0) products.value[i] = { ...products.value[i], isActive: false }
      return null
    } catch {
      return 'Could not remove product — please try again'
    }
  }

  return { products, orders, loading, error, fetchAll, createProduct, updateProduct, deleteProduct }
})
