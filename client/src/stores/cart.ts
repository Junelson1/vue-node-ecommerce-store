import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { useAuthStore } from './auth'
import { useProductsStore } from './products'

export interface CartLine {
  productId: string
  name: string
  priceCents: number
  imageUrl: string | null
  quantity: number
}

interface ServerCart {
  items: CartLine[]
  totalCents: number
  currency: 'SGD'
}

/**
 * Cart synced with the server API (GET/POST/PATCH/DELETE /api/cart)
 * when the user is logged in. When logged out, or when the API is
 * unreachable, it falls back to the previous local-only behaviour
 * (in-memory quantities, product details from the products store).
 */
export const useCartStore = defineStore('cart', () => {
  // Quantities keyed by product id — the local fallback, and a mirror
  // of the server cart so a later API failure keeps the same contents.
  const localItems = ref<Record<string, number>>({})
  const serverLines = ref<CartLine[]>([])
  const synced = ref(false)

  const lines = computed<CartLine[]>(() => {
    if (synced.value) return serverLines.value
    const products = useProductsStore()
    return Object.entries(localItems.value).map(([id, qty]) => {
      const p = products.products.find((x) => x.id === id)
      return {
        productId: id,
        name: p?.name ?? id,
        priceCents: p?.priceCents ?? 0,
        imageUrl: p?.imageUrl ?? null,
        quantity: qty,
      }
    })
  })

  const items = computed(() => {
    const out: Record<string, number> = {}
    for (const line of lines.value) out[line.productId] = line.quantity
    return out
  })

  const count = computed(() => lines.value.reduce((sum, line) => sum + line.quantity, 0))
  const totalCents = computed(() =>
    lines.value.reduce((sum, line) => sum + line.priceCents * line.quantity, 0),
  )

  function applyServerCart(data: ServerCart) {
    serverLines.value = data.items
    localItems.value = Object.fromEntries(data.items.map((item) => [item.productId, item.quantity]))
    synced.value = true
  }

  function authHeaders(): Record<string, string> {
    const auth = useAuthStore()
    return auth.token ? { Authorization: `Bearer ${auth.token}` } : {}
  }

  async function fetchCart() {
    const auth = useAuthStore()
    if (!auth.token) {
      synced.value = false
      return
    }
    try {
      const res = await fetch('/api/cart', { headers: authHeaders() })
      if (!res.ok) throw new Error(`Failed to load cart (${res.status})`)
      applyServerCart((await res.json()) as ServerCart)
    } catch (e) {
      console.warn('[cart] server cart unavailable, using local cart:', e)
      synced.value = false
    }
  }

  function addLocal(productId: string, quantity: number) {
    localItems.value[productId] = (localItems.value[productId] ?? 0) + quantity
  }

  async function add(productId: string, quantity = 1) {
    const auth = useAuthStore()
    if (!auth.token) {
      addLocal(productId, quantity)
      return
    }
    try {
      const res = await fetch('/api/cart/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ productId, quantity }),
      })
      if (!res.ok) throw new Error(`Add to cart failed (${res.status})`)
      applyServerCart((await res.json()) as ServerCart)
    } catch (e) {
      console.warn('[cart] add failed, keeping item locally:', e)
      addLocal(productId, quantity)
    }
  }

  async function updateQuantity(productId: string, quantity: number) {
    const auth = useAuthStore()
    if (!auth.token) {
      if (quantity <= 0) delete localItems.value[productId]
      else localItems.value[productId] = quantity
      return
    }
    try {
      const res = await fetch(`/api/cart/items/${encodeURIComponent(productId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ quantity }),
      })
      if (!res.ok) throw new Error(`Update cart failed (${res.status})`)
      applyServerCart((await res.json()) as ServerCart)
    } catch (e) {
      console.warn('[cart] update failed, updating locally:', e)
      if (quantity <= 0) delete localItems.value[productId]
      else localItems.value[productId] = quantity
    }
  }

  async function remove(productId: string) {
    const auth = useAuthStore()
    if (!auth.token) {
      delete localItems.value[productId]
      return
    }
    try {
      const res = await fetch(`/api/cart/items/${encodeURIComponent(productId)}`, {
        method: 'DELETE',
        headers: authHeaders(),
      })
      if (!res.ok) throw new Error(`Remove from cart failed (${res.status})`)
      applyServerCart((await res.json()) as ServerCart)
    } catch (e) {
      console.warn('[cart] remove failed, removing locally:', e)
      delete localItems.value[productId]
    }
  }

  async function clear() {
    const auth = useAuthStore()
    if (!auth.token) {
      localItems.value = {}
      return
    }
    try {
      const res = await fetch('/api/cart', { method: 'DELETE', headers: authHeaders() })
      if (!res.ok) throw new Error(`Clear cart failed (${res.status})`)
      applyServerCart((await res.json()) as ServerCart)
    } catch (e) {
      console.warn('[cart] clear failed, clearing locally:', e)
      localItems.value = {}
    }
  }

  return { items, lines, count, totalCents, synced, fetchCart, add, updateQuantity, remove, clear }
})
