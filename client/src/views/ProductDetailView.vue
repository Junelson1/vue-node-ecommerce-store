<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useCartStore } from '../stores/cart'
import { useProductsStore } from '../stores/products'

const route = useRoute()
const store = useProductsStore()
const cart = useCartStore()
const slug = ref(String(route.params.slug))
const added = ref(false)

const product = computed(() => store.products.find((p) => p.slug === slug.value))

const stockLabel = computed(() => {
  if (!product.value) return ''
  if (product.value.stock === 0) return 'Out of stock'
  if (product.value.stock <= 5) return `Only ${product.value.stock} left — order soon`
  return `${product.value.stock} in stock`
})

const stockClass = computed(() => {
  if (!product.value || product.value.stock === 0) return 'stock stock-out'
  if (product.value.stock <= 5) return 'stock stock-low'
  return 'stock'
})

function formatPrice(cents: number): string {
  return new Intl.NumberFormat('en-SG', { style: 'currency', currency: 'SGD' }).format(cents / 100)
}

function addToCart() {
  if (!product.value) return
  cart.add(product.value.id)
  added.value = true
  window.setTimeout(() => {
    added.value = false
  }, 1600)
}

onMounted(() => store.fetchProducts())
</script>

<template>
  <div>
    <RouterLink to="/" class="back-link">
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.5"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="m12 19-7-7 7-7" />
        <path d="M19 12H5" />
      </svg>
      Back to shop
    </RouterLink>

    <div v-if="product" class="detail">
      <div class="detail-media">
        <img v-if="product.imageUrl" :src="product.imageUrl" :alt="product.name" />
        <svg
          v-else
          width="120"
          height="120"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.25"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
          <path d="M3 6h18" />
          <path d="M16 10a4 4 0 0 1-8 0" />
        </svg>
      </div>
      <div class="detail-info">
        <span class="badge">{{ product.category }}</span>
        <h1>{{ product.name }}</h1>
        <p class="detail-desc">{{ product.description }}</p>
        <p class="price">{{ formatPrice(product.priceCents) }}</p>
        <p :class="stockClass">{{ stockLabel }}</p>
        <div class="card-actions">
          <button class="btn" :disabled="product.stock === 0" @click="addToCart">
            {{ product.stock === 0 ? 'Out of stock' : added ? 'Added ✓' : 'Add to cart' }}
          </button>
          <RouterLink class="btn btn-secondary" to="/cart">View cart</RouterLink>
        </div>
      </div>
    </div>

    <div v-else-if="store.loading" class="state" role="status">
      <div class="spinner" aria-hidden="true"></div>
      <p>Loading product…</p>
    </div>
    <div v-else class="state" role="alert">
      <h2>Product not found</h2>
      <p>It may have been removed, or the API is not running.</p>
      <RouterLink class="btn btn-primary" to="/">Back to shop</RouterLink>
    </div>
  </div>
</template>
