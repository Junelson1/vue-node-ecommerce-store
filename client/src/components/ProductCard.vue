<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Product } from '../stores/products'
import { useCartStore } from '../stores/cart'

const props = defineProps<{ product: Product }>()

const cart = useCartStore()
const added = ref(false)

const stockLabel = computed(() => {
  if (props.product.stock === 0) return 'Out of stock'
  if (props.product.stock <= 5) return `Only ${props.product.stock} left`
  return `${props.product.stock} in stock`
})

const stockClass = computed(() => {
  if (props.product.stock === 0) return 'stock stock-out'
  if (props.product.stock <= 5) return 'stock stock-low'
  return 'stock'
})

function formatPrice(cents: number): string {
  return new Intl.NumberFormat('en-SG', { style: 'currency', currency: 'SGD' }).format(cents / 100)
}

function addToCart() {
  cart.add(props.product.id)
  added.value = true
  window.setTimeout(() => {
    added.value = false
  }, 1600)
}
</script>

<template>
  <article class="card product-card">
    <div class="product-media">
      <img v-if="product.imageUrl" :src="product.imageUrl" :alt="product.name" loading="lazy" />
      <svg
        v-else
        width="72"
        height="72"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
        <path d="M3 6h18" />
        <path d="M16 10a4 4 0 0 1-8 0" />
      </svg>
    </div>
    <div class="product-body">
      <span class="badge">{{ product.category }}</span>
      <h3>
        <RouterLink :to="`/products/${product.slug}`">{{ product.name }}</RouterLink>
      </h3>
      <p class="product-desc">{{ product.description }}</p>
      <p class="price">{{ formatPrice(product.priceCents) }}</p>
      <p :class="stockClass">{{ stockLabel }}</p>
      <div class="card-actions">
        <button class="btn" :disabled="product.stock === 0" @click="addToCart">
          {{ product.stock === 0 ? 'Out of stock' : added ? 'Added ✓' : 'Add to cart' }}
        </button>
        <RouterLink class="btn btn-secondary" :to="`/products/${product.slug}`">
          Details
        </RouterLink>
      </div>
    </div>
  </article>
</template>
