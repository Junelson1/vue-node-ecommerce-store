<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useCartStore } from '../stores/cart'
import { useProductsStore } from '../stores/products'

const route = useRoute()
const store = useProductsStore()
const cart = useCartStore()
const slug = ref(String(route.params.slug))

const product = computed(() => store.products.find((p) => p.slug === slug.value))

function formatPrice(cents: number): string {
  return new Intl.NumberFormat('en-SG', { style: 'currency', currency: 'SGD' }).format(cents / 100)
}

onMounted(() => store.fetchProducts())
</script>

<template>
  <div>
    <p><RouterLink to="/">← Back to shop</RouterLink></p>
    <div v-if="product" class="card">
      <span class="badge">{{ product.category }}</span>
      <h1>{{ product.name }}</h1>
      <p>{{ product.description }}</p>
      <p class="price">{{ formatPrice(product.priceCents) }}</p>
      <p>{{ product.stock > 0 ? `${product.stock} in stock` : 'Out of stock' }}</p>
      <button class="btn" :disabled="product.stock === 0" @click="cart.add(product.id)">Add to cart</button>
    </div>
    <p v-else-if="store.loading">Loading…</p>
    <p v-else class="notice">Product not found. It may have been removed, or the API is not running.</p>
  </div>
</template>
