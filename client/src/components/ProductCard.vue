<script setup lang="ts">
import { useRouter } from 'vue-router'
import type { Product } from '../stores/products'
import { useCartStore } from '../stores/cart'

defineProps<{ product: Product }>()

const cart = useCartStore()
const router = useRouter()

function formatPrice(cents: number): string {
  return new Intl.NumberFormat('en-SG', { style: 'currency', currency: 'SGD' }).format(cents / 100)
}
</script>

<template>
  <article class="card">
    <span class="badge">{{ product.category }}</span>
    <h3>{{ product.name }}</h3>
    <p>{{ product.description }}</p>
    <p class="price">{{ formatPrice(product.priceCents) }}</p>
    <p>{{ product.stock > 0 ? `${product.stock} in stock` : 'Out of stock' }}</p>
    <button class="btn" :disabled="product.stock === 0" @click="cart.add(product.id)">Add to cart</button>
    <button class="btn btn-secondary" @click="router.push(`/products/${product.slug}`)">Details</button>
  </article>
</template>
