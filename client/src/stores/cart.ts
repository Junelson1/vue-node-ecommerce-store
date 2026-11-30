import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

/**
 * Local cart for Day 1. TODO (Day 3): sync with the server cart API
 * (GET/POST /api/cart) once persistence lands.
 */
export const useCartStore = defineStore('cart', () => {
  const items = ref<Record<string, number>>({})

  const count = computed(() => Object.values(items.value).reduce((a, b) => a + b, 0))

  function add(productId: string) {
    items.value[productId] = (items.value[productId] ?? 0) + 1
  }

  function remove(productId: string) {
    delete items.value[productId]
  }

  function clear() {
    items.value = {}
  }

  return { items, count, add, remove, clear }
})
