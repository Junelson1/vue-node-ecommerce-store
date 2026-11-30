import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface Product {
  id: string
  name: string
  slug: string
  description: string
  priceCents: number
  currency: 'SGD'
  category: string
  stock: number
  imageUrl: string | null
}

export const useProductsStore = defineStore('products', () => {
  const products = ref<Product[]>([])
  const loading = ref(false)
  const error = ref('')

  async function fetchProducts(category?: string) {
    loading.value = true
    error.value = ''
    try {
      const url = category ? `/api/products?category=${encodeURIComponent(category)}` : '/api/products'
      const res = await fetch(url)
      if (!res.ok) throw new Error(`Failed to load products (${res.status})`)
      const data = await res.json()
      products.value = data.products as Product[]
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Failed to load products'
    } finally {
      loading.value = false
    }
  }

  return { products, loading, error, fetchProducts }
})
