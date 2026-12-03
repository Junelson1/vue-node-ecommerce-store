import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useAuthStore } from './auth'
import { useCartStore } from './cart'

export interface OrderItem {
  productId: string
  productName: string
  unitPriceCents: number
  quantity: number
}

export interface Order {
  id: string
  status: 'pending' | 'paid' | 'fulfilled' | 'cancelled' | 'refunded'
  totalCents: number
  currency: 'SGD'
  items: OrderItem[]
  createdAt: string
}

/**
 * Orders from the server API (GET /api/orders, POST /api/orders).
 * Checkout creates an order from the cart; the cart is then empty,
 * so the cart store is re-fetched after a successful checkout.
 */
export const useOrdersStore = defineStore('orders', () => {
  const orders = ref<Order[]>([])
  const lastOrder = ref<Order | null>(null)

  function authHeaders(): Record<string, string> {
    const auth = useAuthStore()
    return auth.token ? { Authorization: `Bearer ${auth.token}` } : {}
  }

  async function fetchOrders() {
    const auth = useAuthStore()
    if (!auth.token) {
      orders.value = []
      return
    }
    try {
      const res = await fetch('/api/orders', { headers: authHeaders() })
      if (!res.ok) throw new Error(`Failed to load orders (${res.status})`)
      orders.value = ((await res.json()) as { orders: Order[] }).orders
    } catch (e) {
      console.warn('[orders] server orders unavailable:', e)
    }
  }

  /** Place an order for the current cart. Returns an error message, or null on success. */
  async function checkout(): Promise<string | null> {
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: authHeaders(),
      })
      const data = await res.json()
      if (!res.ok) return data.error ?? 'Checkout failed'
      lastOrder.value = data as Order
      orders.value = [data as Order, ...orders.value]
      // The server cleared the cart; refresh it so the cart view empties too.
      await useCartStore().fetchCart()
      return null
    } catch (e) {
      console.warn('[orders] checkout failed:', e)
      return 'Checkout failed — please try again'
    }
  }

  return { orders, lastOrder, fetchOrders, checkout }
})
